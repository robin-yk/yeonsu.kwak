# Add speculation rules to every page so that hovering over an internal link
# prerenders its target; the page transition then starts without a load delay.
require "json"

Jekyll::Hooks.register :pages, :post_render do |page|
  next unless page.output_ext == ".html" && page.output.include?('id="navbar"')

  base = page.site.config["baseurl"].to_s
  rules = {
    "prerender" => [{
      "where" => { "and" => [
        { "href_matches" => "#{base}/*" },
        { "not" => { "href_matches" => "#{base}/assets/*" } },
      ] },
      "eagerness" => "moderate",
    }],
  }
  tag = %(<script type="speculationrules">#{JSON.generate(rules)}</script>)
  page.output = page.output.sub("</head>") { "#{tag}</head>" }
end
