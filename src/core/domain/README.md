# Core Domain Model

## Overview

Three separate domain objects with clear separation of concerns:

1. **`ProductLifecycle`** — Physical reality (what the product **IS**)
2. **`ProductEcoAssessment`** — Environmental impact (what the product **DOES** to the environment)
3. **`EcoDbEntry`** — Data source for the impact assessment with full source and traceability information.

## Why Separate?

- **Same lifecycle, different assessments**: One product can be assessed with IDEMAT today, ReCiPe tomorrow
- **Data evolution**: Lifecycle is stable; assessments improve as eco databases update
- **Traceability belongs to assessment**: Mapping decisions, data sources, and calculations are assessment concerns
- **Methodology independence**: Lifecycle doesn't know about eco-costs, carbon footprints, or grading schemes