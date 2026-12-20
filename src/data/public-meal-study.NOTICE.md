# Public study extract

Contains information from **BIG IDEAs Lab Glycemic Variability and Wearable Device Data**, version **1.1.3**, participant **001**, made available under the **Open Data Commons Attribution License (ODC-By) v1.0**.

- Dataset: https://physionet.org/content/big-ideas-glycemic-wearable/1.1.3/
- DOI: https://doi.org/10.13026/aw6y-fc44
- Attribution: Cho, P., Kim, J., Bent, B., & Dunn, J. (2026).
- License terms: https://opendatacommons.org/licenses/by/1-0/
- Original publication: Bent et al. (2021), https://doi.org/10.1038/s41746-021-00465-w

The attributed database extract in `public-meal-study.json` retains this source/license notice. It contains valid EGV values (mg/dL ÷ 18), source food-log labels, supplied food fields and exact-start groups. Person/device metadata and alerts are excluded. Blank nutrients remain null; portion units are not converted. Source wall-clock labels are placed on a fixed numerical axis; a Z suffix is only a computational anchor and does not establish a true UTC offset. This is a modified extract, not an endorsed or original PhysioNet release. File URLs, hashes, conversion and access date are inside the JSON. Rebuild with `scripts/benchmarks/public-meal-study.py` from the two specified original source files.

The independent numerical reference and public-study exports also retain attribution/license information. These records are public research data, not the user's personal records and not simulated glucose. Numerical agreement with an independent implementation does not establish clinical validity, prediction accuracy or causal food effects. No claim from the source paper's wearable model is reproduced.
