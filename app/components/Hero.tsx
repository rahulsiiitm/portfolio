import Image from 'next/image';
import CurrentYear from './CurrentYear';
import SnowCaps from './winter/SnowCaps';
import { SantaHat } from './winter/art';

export default function Hero() {
    return (
        <section id="home" className="relative w-full h-[100svh] min-h-[520px] overflow-hidden bg-black">

            {/* === 0. THE STATIC GLOBAL GRID === */}
            <div className="fixed inset-0 z-20 pointer-events-none bg-grid-pattern opacity-40 mix-blend-multiply"></div>

            {/* 1. BACKGROUND IMAGE */}
            <div className="absolute right-0 top-0 w-full h-full flex items-center justify-end lg:block">
                <Image
                    src="/livery.webp"
                    alt="Background"
                    fill
                    priority
                    quality={75}
                    sizes="100vw"
                />
            </div>

            {/* 2. THE SLANTED "CUTOUT" PANEL - MOBILE OPTIMIZED */}
            <div
                className="absolute top-0 left-[-5%] md:left-[-10%] w-[110%] md:w-[120%] h-full bg-off-white z-10 transform -skew-x-6 md:-skew-x-12 origin-bottom border-r-4 md:border-r-8 border-racing-red"
            >

                {/* 4. CONTENT CONTAINER - MOBILE OPTIMIZED */}
                <div className="absolute inset-0 flex flex-col justify-center px-4 sm:px-6 md:px-40 transform skew-x-6 md:skew-x-12">

                    {/* The "Tag" */}
                    <div className="flex items-center gap-2 md:gap-4 mb-3 md:mb-2">
                        <span className="h-[2px] w-6 md:w-10 bg-racing-red"></span>
                        <span className="text-[10px] md:text-sm font-bold tracking-[0.15em] md:tracking-[0.2em] uppercase text-gray-500">
                            Portfolio • <CurrentYear />
                        </span>
                    </div>

                    {/* The Massive Name - MOBILE OPTIMIZED */}
                    <div>
                        <h1 className="w-fit text-[3rem] sm:text-6xl md:text-[8.8rem] font-black leading-[0.9] tracking-tighter text-carbon-black uppercase">
                            Rahul <br />
                            <span className="relative text-racing-red">Sharma<span aria-hidden="true" className="absolute right-[0.03em] top-[-0.25em] z-20 block w-[0.6em]"><SantaHat className="block w-full rotate-[7deg]" /></span></span>
                            <SnowCaps />
                        </h1>

                        <p className="mt-4 md:mt-6 text-base sm:text-lg md:text-2xl font-medium text-gray-600 max-w-lg leading-relaxed">
                            Engineering intelligence into design.
                            <br />
                            <span className="text-[10px] sm:text-xs md:text-sm uppercase tracking-widest text-gray-400 font-bold block mt-2">
                                B.Tech CSE • Full Stack & AI Engineer
                            </span>
                        </p>
                    </div>

                    {/* Decorative Specs - MOBILE OPTIMIZED */}
                    <div className="absolute bottom-6 md:bottom-10 left-4 sm:left-6 md:left-40 flex gap-4 md:gap-10 text-[9px] md:text-xs font-mono text-gray-400">
                        <div>
                            <p className="text-[8px] md:text-xs">LOC</p>
                            <p className="text-black text-[10px] md:text-xs">SEARCHING...</p>
                        </div>
                        <div>
                            <p className="text-[8px] md:text-xs">STATUS</p>
                            <p className="text-racing-red text-[10px] md:text-xs">ONLINE</p>
                        </div>
                        <div className="hidden sm:block">
                            <p className="text-[8px] md:text-xs">SYS</p>
                            <p className="text-black text-[10px] md:text-xs">NEXT.JS / PYTHON</p>
                        </div>
                    </div>

                </div>
            </div>

        </section>
    );
}
