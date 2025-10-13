interface MasterProduct {
  id: string;
  vendor: Vendor;
  name: Multilingual;
  vendor_description: Multilingual;
  description: Multilingual;
  production_location: Location;
  category: Category;
  is_active: boolean;
  is_online: boolean;
  internal_notes: string;
  industry: string;
  unit_type: string;
  buyer_id: string;
  shipped_from: Location;
  shape: string;
  type: Type;
  sustainability_information: Record<string, any>;
  suitable_for: string[];
  variants?: Variant[];
  images: ImageURLs;
  review: Review;
  other: Other;
}

interface Variant {
  sku: string;
  name: Multilingual;
  size: string;
  url: string;
  colour: Colour;
  grammage: number;
  description?: Multilingual;
  quote_only: boolean;
  min_qty: number;
  custom_design: boolean;
  made_to_order: boolean;
  dimensions_outer: Dimensions;
  dimensions_inner: Dimensions;
  product_group: ProductGroup[];
  customization: string;
  sales_country: Country;
  is_online: boolean;
  is_active: boolean;
  primary_material: MaterialDetails;
  materials: Material[];
  binder_material: Material;
  glue_strip_material: Material[];
  paper_strip_material: Material[];
  liner_type: string;
  liner_material: Material[];
  lid_material: Material[];
  ink_material: Material[];
  cradle_to_cradle: boolean;
  home_compostable: boolean;
  industry_compostable: boolean;
  food_grade_dry_food: boolean;
  food_grade_oily_food: boolean;
  food_grade_wet_food: boolean;
  food_certification: Certification[];
  sku_weight: number;
  load_capacity_weight: number;
  load_capacity_volume: number;
  product_properties: ProductProperties;
  custom_print_properties: CustomPrintProperties;
  mailer_bag_properties: MailerBagProperties;
  mailer_box_properties: MailerBoxProperties;
  shipping_box_properties: ShippingBoxProperties;
  product_bag_properties: ProductBagProperties;
  product_box_properties: ProductBoxProperties;
  food_grade_properties: FoodGradeProperties;
  production_info: ProductionInfo;
  sustainability_info: SustainabilityInfo;
  purchase_info: PurchaseInfo;
  sales_terms: SalesTerms;
  price?: Price;
  review: Review;
  other: Other;
  images: ImageURLs;
  pickler_info: Record<string, any>;
  pickler_url: string;
  pickler_widget_url: string;
  type: string;
}

interface MaterialDetails {
  material: string;
  thickness: number;
  grammage: number;
  certification: Certification[];
  characteristics: string[];
  sustainability: MaterialSustainability;
}

interface Material {
  material: string;
  proportion: number;
  sourcing_country: Country;
  sustainability: MaterialSustainability;
}

interface Dimensions {
  length_mm: number;
  width_mm: number;
  height_mm: number;
  diameter_mm: number;
  volume_ml: number;
  original_length: number;
  original_length_unit: string;
  original_width: number;
  original_width_unit: string;
  original_height: number;
  original_height_unit: string;
  original_diameter: number;
  original_diameter_unit: string;
  original_volume: number;
  original_volume_unit: string;
}

interface MaterialSustainability {
  certification: Certification[];
  designed_for_recycling: boolean;
  mono_material: boolean;
  recycled_content: number;
  actual_recycling: {
    country: string;
    average_collection: number;
    average_recycling: number;
  }[];
}

interface Vendor {
  id: string;
  name: string;
  country: Country;
  description: Multilingual;
  logo_url: string;
  review: Review;
  orders_fulfilled: number;
  average_delivery_time: number;
  average_fault_rate: number;
  private_data: {
    email: string;
    is_active: boolean;
    is_online: boolean;
  };
  other: Other;
}

interface Country extends Array<string> {}

interface Category {
  id: number;
  name: Multilingual;
  label: string;
  path: string;
  description: string;
}

interface Type {
  id: number;
  name: Multilingual;
  order_unit: string;
  comparison_unit: string;
  size_illustration_image: string;
}

interface ImageURLs {
  primary_image: string;
  supplementary_media: {
    url: string;
    usage: string;
  }[];
}

interface ProductGroup
  extends Array<{
    id: string;
    name: Multilingual;
  }> {}

interface Certification
  extends Array<{
    id: string;
    name: Multilingual;
  }> {}

interface ProductProperties {
  default_labelling: string;
  colour_outside: Colour;
  colour_main: Colour;
  colour_inside: Colour;
  pattern: string;
  print_method: string;
  print_ink: string;
  print_material: Material;
  print_coverage: number;
  other: Other;
}

interface CustomPrintProperties {
  custom_print: boolean;
  cmyk: boolean;
  pms: boolean;
  digital: boolean;
  offset: boolean;
  flexo: boolean;
  multi_print: boolean;
  included_sides: number;
  included_inner_sides: number;
  included_colours: number;
  included_coverage: number;
  included_size: Dimensions;
  dieline: string;
  instructions: string;
  advice: string;
  reasons_for_failure: string;
  other: Other;
}

interface MailerBagProperties {
  closure: boolean;
  autolock: boolean;
  resealable: boolean;
  sealable: boolean;
  fluting: string;
  layers: string;
  ect: string;
  bct: string;
  other: Other;
}

interface MailerBoxProperties {
  fefco: string;
  postal_size: Dimensions;
  autolock: boolean;
  glue_string: string;
  other: Other;
}

interface ShippingBoxProperties {
  fefco: string;
  autolock: boolean;
  other: Other;
}

interface ProductBagProperties {
  other: Other;
}

interface ProductBoxProperties {
  fefco: string;
  autolock: boolean;
  liner: string;
  construction: string;
  lid: string;
  edge: string;
  substrate: string;
  finish: string;
  other: Other;
}

interface FoodGradeProperties {
  food_grade: boolean;
  liner: string;
  lid: string;
  spigot: string;
  other: Other;
}

interface Colour {
  name: string;
  cmyk: string;
  pms: string;
  other: Other;
}

interface ProductionInfo {
  site: string;
  material_production_location: Location;
  converting_location: Location;
  print_location: Location;
  warehouse_location: Location;
  region: string;
  ethical_work_conditions: Multilingual;
  electicity: Usage;
  water: Usage;
  chemical: Usage;
  certification: Certification[];
  other: Other;
}

interface Usage {
  source: string;
  usage: number;
  other: Other;
}

interface SustainabilityInfo {
  end_of_life?: boolean;
  compostable?: boolean;
  biodegradable?: boolean;
  sustainability?: Multilingual;
  co2_compensated?: number;
  other?: Other;
}

interface PurchaseInfo {
  product_bundle: Bundle;
  purchasing_sales_bundle: Bundle;
  sales_bundle: Bundle;
  pallet_bundle: Bundle;
  pallet_size: Dimensions;
  shipped_from: Location;
  time_to_ship: number;
  shipping_time: {
    country: Country;
    time: number;
  }[];
  private_data: {
    sku: string;
    moq: number;
    inprice: Price;
    price_model: Record<string, any>;
    incremental_rebates: Record<string, any>;
    other: Other;
  };
  other: Other;
}

interface Bundle {
  name: string;
  quantity: number;
  weight: number;
  other: Other;
}

interface SalesTerms {
  moq: number;
  product_bundle: Bundle;
  purchasing_sales_bundle: Bundle;
  sales_bundle: Bundle;
  pallet_bundle: Dimensions;
  pallet_size: Dimensions;
  other: Other;
}

interface Price {
  increments: {
    volume: number;
    price: {
      price: number;
      currency: string;
    }[];
  }[];
  other: Other;
}

interface Location {
  street: string;
  zip: string;
  city: string;
  country: string;
  other: Other;
}

interface Multilingual
  extends Array<{
    language: string;
    value: string;
    source: string;
  }> {}

interface Review
  extends Array<{
    average_score: number;
    number_reviews: number;
    recent_reviews: {
      score: number;
      reviewer: string;
      text: Multilingual;
    }[];
  }> {}

interface Other {
  [key: string]: any;
}

export { MasterProduct, Variant };
