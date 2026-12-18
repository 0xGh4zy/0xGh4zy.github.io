# frozen_string_literal: true
#
# Hideout prose pipeline
# ----------------------
# Runs after Markdown is converted to HTML (before the layout is applied) for
# posts, garden notes, findings, journal entries and Markdown pages. It never
# changes the words of an article — it only adds attributes and wrappers:
#
#  * Bidi: block elements get dir="auto" so each paragraph/heading/list/table
#    picks its own direction from its first strong character. Regions where the
#    author already set `dir` (e.g. <div dir="rtl" markdown="1">) are left
#    exactly as written, so older posts render the way they were authored.
#  * Inline code / technical tokens outside author-directed regions are
#    isolated as LTR (payloads, paths, URLs never get scrambled in Arabic text).
#  * Code blocks are forced LTR, labelled (terminal / http / sql …) and plain
#    blocks that look like HTTP messages are highlighted with Rouge's HTTP lexer.
#  * Images get loading="lazy", decoding="async" and intrinsic width/height
#    (read from PNG/JPEG/GIF/WebP headers) to avoid layout shift.
#  * External links get class="ext" + rel="noopener".
#  * Tables are wrapped in a keyboard-scrollable region.
#  * h2/h3 get anchor links; a table of contents is stored in page.toc_items.

require "nokogiri"
require "rouge"

module Hideout
  module Prose
    module_function

    AUTO_BLOCKS = %w[p ul ol h2 h3 h4 h5 h6 blockquote table td th dl dt dd figcaption details summary].freeze
    TERMINAL_LANGS = %w[bash sh shell zsh console shell-session powershell ps1 cmd terminal].freeze
    LANG_LABELS = {
      "plaintext" => "text", "text" => "text", "http" => "http", "sql" => "sql",
      "html" => "html", "xml" => "xml", "js" => "javascript", "javascript" => "javascript",
      "json" => "json", "python" => "python", "py" => "python", "php" => "php",
      "yaml" => "yaml", "yml" => "yaml", "go" => "go", "c" => "c", "cpp" => "c++",
      "java" => "java", "ruby" => "ruby", "rb" => "ruby", "diff" => "diff",
      "nginx" => "nginx", "dockerfile" => "dockerfile", "markdown" => "markdown"
    }.freeze
    HTTP_START = %r{\A\s*(?:(?:GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS|TRACE|CONNECT)\s+\S+\s+HTTP/\d(?:\.\d)?|HTTP/\d(?:\.\d)?\s+\d{3})}

    def process(doc, site)
      html = doc.content.to_s.dup.force_encoding(Encoding::UTF_8)
      return if html.strip.empty?

      frag = Nokogiri::HTML5.fragment(html, Encoding::UTF_8.name)
      explicit = frag.css("[dir]").to_a

      code_blocks(frag)
      bidi(frag, explicit)
      images(frag, site)
      links(frag, site)
      tables(frag)
      doc.data["toc_items"] = headings(frag)

      doc.content = frag.to_html(encoding: Encoding::UTF_8.name).force_encoding(Encoding::UTF_8)
    end

    def in_explicit?(node, explicit)
      return true if explicit.include?(node)
      node.ancestors.any? { |a| explicit.include?(a) }
    end

    def bidi(frag, explicit)
      frag.css(AUTO_BLOCKS.join(",")).each do |el|
        next if in_explicit?(el, explicit)
        next if el.ancestors("pre").any? || el.ancestors(".code-block").any?
        el["dir"] = "auto"
      end
      # Isolate inline technical tokens as LTR — but not inside regions the
      # author directed by hand (they may have pre-arranged the visual order).
      frag.css("code, kbd, samp").each do |el|
        next if el.ancestors("pre").any?
        next if in_explicit?(el, explicit)
        el["dir"] ||= "ltr"
      end
    end

    def code_blocks(frag)
      frag.css("div.highlighter-rouge, pre").each do |el|
        next if el.name == "pre" && (el.ancestors("div.highlighter-rouge").any? || el.ancestors(".code-block").any?)

        pre = el.name == "pre" ? el : el.at_css("pre")
        next unless pre

        lang = (el["class"].to_s[/language-([\w+-]+)/, 1] || "plaintext").downcase
        text = pre.text

        if %w[plaintext text].include?(lang) && text.match?(HTTP_START)
          lang = "http"
          code = pre.at_css("code") || pre
          code.inner_html = Rouge::Formatters::HTML.new.format(Rouge::Lexers::HTTP.new.lex(text))
        end

        kind =
          if TERMINAL_LANGS.include?(lang) then "terminal"
          elsif lang == "http" then (text =~ /\A\s*HTTP\// ? "http-response" : "http-request")
          elsif %w[plaintext text].include?(lang) && text.strip.match?(%r{\Ahttps?://\S+\z}) then "url"
          elsif %w[plaintext text].include?(lang) && text.strip.lines.size <= 3 then "payload"
          else "code"
          end

        label =
          case kind
          when "terminal" then "terminal · #{lang}"
          when "http-request" then "http · request"
          when "http-response" then "http · response"
          when "url" then "url"
          when "payload" then "payload"
          else LANG_LABELS.fetch(lang, lang)
          end

        wrapper = Nokogiri::XML::Node.new("figure", frag.document)
        wrapper["class"] = "code-block code-#{kind}"
        wrapper["dir"] = "ltr"
        wrapper["data-lang"] = lang
        head = Nokogiri::XML::Node.new("figcaption", frag.document)
        head["class"] = "code-head"
        span = Nokogiri::XML::Node.new("span", frag.document)
        span["class"] = "code-lang"
        span.content = label
        head.add_child(span)

        el.replace(wrapper)
        wrapper.add_child(head)
        wrapper.add_child(el)
        pre["dir"] = "ltr"
        pre["tabindex"] = "0"
      end
    end

    def image_size(path)
      File.open(path, "rb") do |f|
        head = f.read(32) || ""
        if head.start_with?("\x89PNG".b)
          return head[16, 8].unpack("NN")
        elsif head.start_with?("GIF8")
          return head[6, 4].unpack("vv")
        elsif head.start_with?("RIFF") && head[8, 4] == "WEBP"
          f.seek(0)
          data = f.read(40)
          case data[12, 4]
          when "VP8X" then return [1 + (data[24, 3] + "\0").unpack1("V"), 1 + (data[27, 3] + "\0").unpack1("V")]
          end
        elsif head.start_with?("\xFF\xD8".b)
          f.seek(2)
          loop do
            marker = f.read(2) or break
            break unless marker.getbyte(0) == 0xFF
            code = marker.getbyte(1)
            len = f.read(2).unpack1("n")
            if (0xC0..0xCF).cover?(code) && ![0xC4, 0xC8, 0xCC].include?(code)
              h, w = f.read(5).unpack("xnn")
              return [w, h]
            end
            f.seek(len - 2, IO::SEEK_CUR)
          end
        end
      end
      nil
    rescue StandardError
      nil
    end

    def images(frag, site)
      frag.css("img").each do |img|
        img["loading"] ||= "lazy"
        img["decoding"] ||= "async"
        src = img["src"].to_s
        next if img["width"] || !src.start_with?("/") || src.start_with?("//")

        path = File.join(site.source, src.split(/[?#]/).first)
        if (size = image_size(path))
          img["width"], img["height"] = size.map(&:to_s)
        end
      end
    end

    def links(frag, site)
      host = URI(site.config["url"].to_s).host.to_s.downcase rescue ""
      frag.css("a[href]").each do |a|
        href = a["href"].to_s
        next unless href =~ %r{\Ahttps?://}i
        link_host = (URI(href).host.to_s.downcase rescue "")
        next if link_host == host

        a["class"] = [a["class"], "ext"].compact.join(" ")
        rel = a["rel"].to_s.split
        rel |= %w[noopener]
        a["rel"] = rel.join(" ")
        a["dir"] ||= "ltr" if a.text.strip =~ %r{\A(https?://|www\.|[\w.-]+\.\w{2,}/)}i
      end
    end

    def tables(frag)
      frag.css("table").each do |t|
        next if t.parent && t.parent["class"].to_s.include?("table-wrap")
        wrap = Nokogiri::XML::Node.new("div", frag.document)
        wrap["class"] = "table-wrap"
        wrap["tabindex"] = "0"
        wrap["role"] = "region"
        wrap["aria-label"] = "Table"
        t.replace(wrap)
        wrap.add_child(t)
      end
    end

    def headings(frag)
      items = []
      frag.css("h2[id], h3[id]").each do |h|
        text = h.text.strip
        items << { "level" => h.name[1].to_i, "id" => h["id"], "text" => text }
        a = Nokogiri::XML::Node.new("a", frag.document)
        a["class"] = "h-anchor"
        a["href"] = "##{h['id']}"
        a["aria-label"] = "Link to “#{text}”"
        a.content = "#"
        h.add_child(a)
      end
      items
    end
  end
end

PROSE_COLLECTIONS = %w[posts].freeze

Jekyll::Hooks.register :documents, :post_convert do |doc|
  next unless PROSE_COLLECTIONS.include?(doc.collection.label)
  next unless %w[.md .markdown].include?(doc.extname.downcase)
  Hideout::Prose.process(doc, doc.site)
end

# Markdown pages opt in with `prose: true` (pages mixing bilingual UI markup
# shouldn't have their blocks auto-directed).
Jekyll::Hooks.register :pages, :post_convert do |page|
  next unless page.data["prose"]
  next unless %w[.md .markdown].include?(page.ext.to_s.downcase)
  Hideout::Prose.process(page, page.site)
end
