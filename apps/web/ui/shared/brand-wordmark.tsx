import { cn, QRFREAKS_ICON_PATH, QRFREAKS_NAME } from "@dub/utils";

export function BrandWordmark({
  className,
  symbol = false,
}: {
  className?: string;
  symbol?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-lg font-bold leading-none text-neutral-900", className)}>
      <img
        src={QRFREAKS_ICON_PATH}
        alt={symbol ? QRFREAKS_NAME : ""}
        width={32}
        height={32}
        className="aspect-square h-full w-auto shrink-0 object-contain"
      />
      {!symbol && <span>{QRFREAKS_NAME}</span>}
    </span>
  );
}
