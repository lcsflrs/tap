type CatalogFooterProps = {
  onGenerate?: () => void;
};

export function CatalogFooter({ onGenerate }: CatalogFooterProps) {
  return (
    <footer className="border-t border-gray-200 bg-white px-4 py-3">
      <button
        type="button"
        onClick={onGenerate}
        className="w-full rounded-xl bg-black px-4 py-3.5 text-sm font-semibold tracking-wide text-white uppercase transition-colors hover:bg-neutral-900 active:bg-neutral-950"
      >
        Gerar Ficha
      </button>
    </footer>
  );
}
