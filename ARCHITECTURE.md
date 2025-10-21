# EcoScore Service Architecture

## Overview

This service computes environmental impact assessments for products using a clean, SOLID architecture that separates concerns and enables easy testing and evolution.

## Flow

```
{product, variant}
    ↓
ProductLifecycle (via LLM extraction)
    ↓
ProductEcoAssessment (via mapping + eco DB + calculation)
    ↓
Storage/Display
```

---

## Layer 1: Core Domain

**Location**: `src/core/domain/`

### ProductLifecycle

Physical description of a product and its journey. Database-agnostic, methodology-agnostic.

**Contains:**

- Identity (name, SKU, category)
- Functional unit (mass, volume, dimensions)
- Bill of materials (materials, masses, tags)
- Manufacturing (location, energy, processes)
- Transport (legs with origin/destination/mode/distance)
- End of life (region, disposal scenario)

### ProductEcoAssessment

Complete environmental impact assessment with full traceability.

**Contains:**

- Lifecycle reference (what was assessed, when)
- Assessment config (methodology, eco DB version)
- Breakdown by stage (materials, manufacturing, transport, EOL)
- Totals (per kg, per item)
- Score (grade A+ to G)
- **Traceability** (mapping decisions, eco DB entries used, calculation log)

---

## Layer 2: Ports (Interfaces)

**Location**: `src/core/ports/`

### AttributeMapper

```ts
interface AttributeMapper {
  mapMaterial(input: { name; tags; candidates }): Promise<MappingResult>;
  mapTransportMode(input: { mode; candidates }): Promise<MappingResult>;
  mapRegion(input: { name; candidates }): Promise<MappingResult>;
}
```

**Returns**: Full traceability (ecoDbId, rationale, confidence, mapped_by, alternatives_considered)

### EcoDbProvider

```ts
interface EcoDbProvider {
  // Factor lookups (by exact ecoDbId)
  getMaterial(ecoDbId): Promise<MaterialFactors>;
  getTransportCategory(ecoDbId): Promise<TransportCategoryFactors>;
  getEolType(ecoDbId): Promise<EolTypeFactors>;
  getRegionalEolMix(materialEcoDbId, region): Promise<RegionalEolMix>;

  // Search (for mapping - returns filtered candidates)
  searchMaterials(query): Promise<MaterialCandidate[]>;
  searchTransportModes(query): Promise<TransportCandidate[]>;
  searchRegions(query): Promise<RegionCandidate[]>;
}
```

**Key**: Search methods return **filtered candidates** (not entire DB) to avoid token bloat

---

## Layer 3: Services

**Location**: `src/core/services/`

### LifecycleMapper

**Responsibility**: `{product, variant}` → `ProductLifecycle`

**Strategy**: Lazy LLM extraction

- Throws entire product data at LLM
- Uses Zod schema for validation
- Fast to implement, flexible, type-safe
- **No detailed traceability needed** (internal transformation)

### EcoAssessorService

**Responsibility**: `ProductLifecycle` → `ProductEcoAssessment`

**Orchestration**:

1. For each material:
   - Search eco DB for candidates (≤10)
   - Map to ecoDbId via AttributeMapper (with full traceability)
   - Fetch factors from EcoDbProvider
   - Calculate impact (pure math: factor × quantity)
2. For each transport leg: (similar)
3. For each EOL scenario: (similar)
4. Aggregate totals (sum all stages)
5. Assign grade (thresholds)
6. Build complete traceability

**Key**: Delegates mapping/lookup/calculation, focuses on orchestration

---

## Layer 4: Adapters

**Location**: `src/adapters/`

### LlmAttributeMapper (implements AttributeMapper)

**Strategy**: Targeted LLM mapping

- Receives **filtered candidates** (not entire eco DB)
- Sends concise prompt with input + candidates
- Returns structured `MappingResult` with rationale + confidence
- **Full traceability** for every decision

**Token optimization**:

```
Input material: "Recycled paper"
Candidates (10):
1. A.120.01.101: Recycled paper - Market average
2. A.120.01.102: Virgin paper - Market average
...

↓ LLM decides ↓

{
  eco_db_id: "A.120.01.101",
  rationale: "Exact match on recycled content",
  confidence: 0.95,
  alternatives_considered: [...]
}
```
