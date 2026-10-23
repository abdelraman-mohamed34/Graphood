const BLUR_LAYERS = [1, 2, 4, 8, 16];

export default function BottomBlur({ className }: { className: string }) {
    return (
        <div aria-hidden="true" className={`pointer-events-none select-none ${className}`}>
            {BLUR_LAYERS.map((blur, index) => {
                const start = index * 20;
                const mask = `linear-gradient(to bottom, transparent ${start}%, black ${start + 20}%)`;

                return (
                    <div
                        key={blur}
                        className="absolute inset-0"
                        style={{
                            backdropFilter: `blur(${blur}px)`,
                            WebkitBackdropFilter: `blur(${blur}px)`,
                            maskImage: mask,
                            WebkitMaskImage: mask,
                        }}
                    />
                );
            })}
        </div>
    );
}
