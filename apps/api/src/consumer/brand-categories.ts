export const brandCategories = ['cars', 'mobiles', 'bikes', 'laptops', 'tvs', 'banks', 'clothing', 'fuel'] as const;
export type BrandCategory = (typeof brandCategories)[number];

export function isBrandCategory(value: string | null): value is BrandCategory {
  return brandCategories.some(category => category === value);
}
