# Map Editions

[Explore Map Editions](https://coolcode.ca/mapeditions/). An independent viewer for Ontario’s historical National Topographic System maps. All year labels come from the Ontario Council of University Libraries (OCUL) Geo Community catalogue.

<!-- coolcode:guide -->
Drag the divider across Toronto Harbour to compare the islands and waterfront in 1909 and 1949. Try Niagara to trace the Welland Canal or Waterloo to follow the street grid. Search by map title or sheet number, choose two editions and move both maps together. A sheet number identifies a mapped area. Map dates are publication labels and can differ from the date of a survey.
<!-- /coolcode:guide -->

## Sources

[OCUL Historical Topographic Map Digitization Project](https://ocul.on.ca/topomaps/) · [collection](https://ocul.on.ca/topomaps/collection/) · [catalogue JSON](https://topomaps.scholarsportal.info/combined_namesort.json) · [use and credit](https://ocul.on.ca/topomaps/faq/). Public domain Canadian government topographic sheets, digitized by Ontario’s university libraries. See each sheet’s imprint for its original producer. Some historical language and names are offensive or obsolete. Featured images are reduced copies with the margins retained. Each image links to its full scan.

The reviewed historical catalogue was retrieved on 13 December 2026. It contains 1,088 scans. The importer keeps each identifier, title, printed sheet number and publication label, including dates spanning two years. The index, local scans and example alignments are an editorial edition. Historic boundaries and sheet coverage can vary. Comparing two scans can reveal a change in symbols or survey methods as well as changes on the ground. Do not use the overlays for navigation, property boundaries or measuring distances.

## Expand or customize

1. To review a new catalogue, run `python3 scripts/catalogue.py --fetch`. The script validates the JSON and writes a candidate file under the supplied path. Use `--source path/to/saved.json --date YYYY-MM-DD` for retained copies. Compare it to the existing edition before replacing `web/catalogue.json`. Keep previous versions in Git. Review the public year range and update the metadata if needed.
2. Configure guided comparisons in `web/tours.json`. Each entry uses two catalogue identifiers and a matching printed sheet number and scale. For each frame record the reference image width, left and top offsets and span in pixels. Use common landmarks to check the fit. The centre is a fraction of that span east and south of the frame origin. Set a starting magnification and a prompt. To prepare a reduced JPEG, download the named public JPEG to a local directory and use ImageMagick `convert -define jpeg:size=3500x2400 INPUT.jpg -resize '3000x>' -sampling-factor 4:2:0 -strip -quality 85 web/previews/IDENTIFIER.jpg`. This step is only needed for new guided examples. Other sheets use their OCUL scans on explicit request.
3. Run `node --test tests/*.test.mjs`, `python3 -m unittest discover -s tests -v`, `python3 scripts/build.py` and `python3 tests/browser_smoke.py` (install the test requirements and Chromium). Preview with `python3 -m http.server -d dist`. Commit reviewed inputs, tests and source to main. GitHub Pages publishes after validation. There is no scheduled job or credential.
4. Reuse the sheet number and scale for matching editions and the full OCUL identifier for individual scans. Search runs locally. Opening remote scans or following outbound links contacts the selected host. The app does not persist searches. Shared links use a URL fragment.
