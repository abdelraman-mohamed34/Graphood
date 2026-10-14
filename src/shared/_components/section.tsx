import React, { ReactNode } from 'react'

interface ReusableSectionProps {
    id?: string
    grid?: string
    title?: string
    children?: ReactNode
    className?: string
    containerClassName?: string
}

export default function Section({
    grid = "y",
    id,
    title,
    children,
    className = "",
    containerClassName = ""
}: ReusableSectionProps) {
    return (
        <section
            id={id}
            className={`w-full min-h-[85vh] py-16 lg:py-24 px-5 ${className}`}
        >
            <div className={`mx-auto h-full w-full gap-8 flex justify-center flex-col ${grid === "y" && "lg:grid lg:grid-cols-[390px_1fr]"} ${containerClassName}`}>
                {title && (
                    <h2 className="text-5xl tracking-tight text-white w-full">
                        {title}
                    </h2>
                )}
                <div className="flex">
                    {children}
                </div>
            </div>
        </section>
    )
}