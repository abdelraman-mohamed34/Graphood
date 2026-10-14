const BLUR_LAYERS = [1, 2, 4, 8, 16];

export default function HomeBottomBlur() {
    return (
        <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-x-0 bottom-0 z-40 hidden h-[clamp(120px,22svh,220px)] select-none md:block"
        >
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
