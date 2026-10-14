import styles from "./rolling-text.module.css";

interface RollingTextProps {
    text: string;
    words?: boolean;
    offset?: number;
    segmentCount?: number;
}

export default function RollingText({ text, words = false, offset = 0, segmentCount }: RollingTextProps) {
    // Animate whole Arabic words to preserve joined letter shapes.
    const segments = words ? text.split(" ") : Array.from(text);
    const total = segmentCount ?? offset + segments.length;

    return (
        <span className={styles.text}>
            <span className="sr-only">{text}</span>
            <span aria-hidden="true" className={styles.segments}>
                {segments.map((segment, index) => {
                    const content = (segment === " " ? "\u00a0" : segment) +
                        (words && index < segments.length - 1 ? "\u00a0" : "");

                    return (
                        <span key={index} className={styles.clip}>
                            <span
                                className={styles.strip}
                                style={{ transitionDelay: `${((offset + index) / Math.max(1, total - 1)) * 80}ms` }}
                            >
                                <span className={styles.copy}>{content}</span>
                                <span className={styles.copy}>{content}</span>
                            </span>
                        </span>
                    );
                })}
            </span>
        </span>
    );
}
