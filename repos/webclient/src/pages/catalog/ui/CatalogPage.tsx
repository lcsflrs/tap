import { useCatalogStore } from "@/entities/product/model/catalog.store";
import { ProductCarousel } from "./ProductCarousel";

type CatalogPageProps = {
  id: string;
};

export function CatalogPage({ id }: CatalogPageProps) {
  void id;

  const products = useCatalogStore((s) => s.products);
  // Duplicate for snap-loop visuals; store keeps unique products only.
  const carouselItems = [...products, ...products];

  return (
    <div className="py-4">
      <ProductCarousel items={carouselItems} />
    </div>
  );
}
