export type CatalogCategoryId =
  | "cervejas"
  | "ice"
  | "corote"
  | "destilados"
  | "energeticos"
  | "refrigerantes"
  | "gelo";

export type CatalogCategory = {
  id: CatalogCategoryId;
  title: string;
};

export type CatalogItem = {
  id: string;
  categoryId: CatalogCategoryId;
  name: string;
  dose: string;
  recipiente: string;
  valor: string;
};
