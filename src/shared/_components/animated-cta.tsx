"use client";

import { motion, type Transition } from "framer-motion";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { useLocale } from "next-intl";
import type { ComponentProps, MouseEventHandler, ReactNode } from "react";

import { cn } from "@/lib/utils";
import { Link } from "@/i18n/navigation";
import { useLightweightMotion } from "@/shared/lib/hooks/use-lightweight-motion";

const MotionLink = motion.create(Link);

interface CtaAppearanceProps {
  children: ReactNode;
  outline?: boolean;
  className?: string;
}

type AnimatedCtaProps = CtaAppearanceProps & (
  | { href: ComponentProps<typeof Link>["href"]; type?: never; onClick?: never; disabled?: never; isLoading?: never }
  | { href?: never; type?: "button" | "submit" | "reset"; onClick?: MouseEventHandler<HTMLButtonElement>; disabled?: boolean; isLoading?: boolean }
);

export default function AnimatedCta({
  href,
  children,
  outline = false,
  className,
  type = "button",
  onClick,
  disabled = false,
  isLoading = false,
}: AnimatedCtaProps) {
  const reduceMotion = useLightweightMotion();
  const isRtl = useLocale() === "ar";
  const direction = isRtl ? -1 : 1;
  const busy = disabled || isLoading;
  const transition: Transition = {
    duration: reduceMotion ? 0 : 0.5,
    ease: [0.76, 0, 0.24, 1],
  };
  const animationProps = {
    initial: "rest",
    animate: "rest",
    whileHover: busy ? undefined : "hovered",
    whileFocus: busy ? undefined : "hovered",
    variants: { rest: { color: "#ffffff" }, hovered: { color: "#141414" } },
    transition: { duration: reduceMotion ? 0 : 0.3 },
    className: cn(
      "relative isolate inline-flex min-h-[50px] min-w-0 max-w-full items-center overflow-hidden ps-5 pe-14 py-3 text-start text-base font-medium leading-tight focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-light disabled:pointer-events-none disabled:opacity-60 md:text-[20px]",
      "text-white",
      outline ? "border border-white bg-[#141414]" : "bg-white",
      className,
    ),
  };

  const content = (
    <>
      <motion.span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-0 ${outline ? "bg-white" : "bg-primary"}`}
        style={{ transformOrigin: (outline !== isRtl) ? "left center" : "right center" }}
        variants={{ rest: { scaleX: outline ? 0 : 1 }, hovered: { scaleX: outline ? 1 : 0 } }}
        transition={transition}
      />
      <motion.span
        className="relative z-10 min-w-0"
        aria-live={href === undefined ? "polite" : undefined}
        variants={{ rest: { x: 0 }, hovered: { x: direction * 28 } }}
        transition={{ ...transition, delay: reduceMotion ? 0 : 0.04 }}
      >
        {children}
      </motion.span>
      {isLoading ? (
        <span aria-hidden="true" className="absolute end-5 z-10 flex size-[18px] items-center justify-center">
          <LoaderCircle className="size-[18px] animate-spin motion-reduce:animate-none" />
        </span>
      ) : (
        <>
          <motion.span
            aria-hidden="true"
            className="absolute end-5 z-10 flex size-[18px] items-center justify-center"
            variants={{ rest: { x: 0, opacity: 1 }, hovered: { x: direction * 48, opacity: 0 } }}
            transition={{ ...transition, duration: reduceMotion ? 0 : 0.3 }}
          >
            <ArrowRight className="size-[18px] rtl:rotate-180" strokeWidth={1.8} />
          </motion.span>
          <motion.span
            aria-hidden="true"
            className="absolute start-5 z-10 flex size-[18px] items-center justify-center"
            variants={{ rest: { x: direction * -48, opacity: 0 }, hovered: { x: 0, opacity: 1 } }}
            transition={{ ...transition, delay: reduceMotion ? 0 : 0.12 }}
          >
            <ArrowRight className="size-[18px] rtl:rotate-180" strokeWidth={1.8} />
          </motion.span>
        </>
      )}
    </>
  );

  if (href !== undefined) {
    return <MotionLink href={href} {...animationProps}>{content}</MotionLink>;
  }

  return (
    <motion.button type={type} disabled={busy} aria-busy={isLoading || undefined} onClick={onClick} {...animationProps}>
      {content}
    </motion.button>
  );
}
