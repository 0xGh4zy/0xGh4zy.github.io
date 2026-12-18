# frozen_string_literal: true
#
# Keeps the build tooling invisible to visitors: removes the generator
# <meta> tag and the "SEO tag" marker comments that plugins add to every page.

GENERATOR_META = %r{\s*<meta name="generator"[^>]*>}i.freeze
SEO_COMMENTS = /\s*<!-- (?:Begin|End) Jekyll SEO tag[^>]*-->/i.freeze

Jekyll::Hooks.register [:pages, :documents], :post_render do |item|
  next unless item.output.is_a?(String) && item.output_ext == ".html"
  item.output = item.output.gsub(GENERATOR_META, "").gsub(SEO_COMMENTS, "")
end
