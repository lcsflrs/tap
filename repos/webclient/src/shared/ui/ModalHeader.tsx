import { X, ChevronLeft } from "lucide-react";

type ModalHeaderProps = {
  title: string;
  onClose?: () => void;
  onBack?: () => void;
  className?: string;
};

export function ModalHeader({
  title,
  onClose,
  onBack,
  className = "",
}: ModalHeaderProps) {
  return (
    <div className="flex w-full flex-row items-center justify-between px-4 pt-3 pb-2">
      {onBack ? (
        <button
          type="button"
          onClick={onBack}
          className="-ml-2 p-2 text-gray-700"
          aria-label="Voltar"
        >
          <ChevronLeft className="h-6 w-6" />
        </button>
      ) : null}
      <h2
        className={`!m-0 text-lg !font-semibold !text-gray-900 ${onBack ? "" : "ml-1"} ${className}`}
      >
        {title}
      </h2>
      {onClose ? (
        <button
          type="button"
          onClick={onClose}
          className="-mr-2 ml-auto p-2 text-gray-700"
          aria-label="Fechar"
        >
          <X className="h-6 w-6" />
        </button>
      ) : (
        <span className="w-10" />
      )}
    </div>
  );
}
