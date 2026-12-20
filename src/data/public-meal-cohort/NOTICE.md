# Attributed public study database extract

Contains information from **BIG IDEAs Lab Glycemic Variability and Wearable Device Data v1.1.3**, made available under the **Open Data Commons Attribution License v1.0 (ODC-By)**.

- Dataset: https://physionet.org/content/big-ideas-glycemic-wearable/1.1.3/
- DOI: https://doi.org/10.13026/aw6y-fc44
- Attribution: Cho, P., Kim, J., Bent, B., & Dunn, J. (2026).
- License: https://opendatacommons.org/licenses/by/1-0/
- Original publication: Bent et al. (2021), https://doi.org/10.1038/s41746-021-00465-w
- Accessed: 2026-12-21 (Asia/Shanghai).

This modified database contains selected EGV and food-log fields for assessable participants 001–016, independent numerical references, and a complete availability catalog. Participant 003 has a headerless food log: only its source/availability metadata is included, without assumed field mappings or analysis. Original person/device metadata, alerts, photographs and other wearable streams are excluded. Missing fields remain unknown. Source wall-clock labels use a fixed numerical axis, not verified UTC offsets. No source clock is repaired or shifted to obtain a response.

The 32 versioned source files and their byte counts/SHA-256 values are pinned in `scripts/benchmarks/public-meal-cohort-sources.json`. Rebuild with `python3 scripts/benchmarks/public-meal-cohort.py /path/to/participant-folders`. The source database attribution/license remains in every packet, reference, UI and exported report. No endorsement is implied. These public measurements are distinct from personal records and simulated examples. Numerical agreement does not establish clinical validity or causal food effects.
