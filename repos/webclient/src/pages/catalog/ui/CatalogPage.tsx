import { CartFab } from "@/features/cart";
import { useCatalogStore } from "@/entities/product/model/catalog.store";
import { CatalogBottomChrome } from "./CatalogBottomChrome";
import { ProductCarousel } from "./ProductCarousel";

type CatalogPageProps = {
  id: string;
};

export function CatalogPage({ id }: CatalogPageProps) {
  void id;

  const categories = useCatalogStore((s) => s.categories);
  const products = useCatalogStore((s) => s.products);

  return (
    <div className="flex flex-col gap-4 py-4 pb-24">
      {categories.map((category, index) => {
        const items = products.filter(
          (product) => product.categoryId === category.id,
        );
        // Duplicate for snap-loop visuals; store keeps unique products only.
        const carouselItems = [...items, ...items];

        return (
          <ProductCarousel
            key={category.id}
            title={category.title}
            items={carouselItems}
            index={index}
          />
        );
      })}
      <CartFab />
      <CatalogBottomChrome />
    </div>
  );
}
