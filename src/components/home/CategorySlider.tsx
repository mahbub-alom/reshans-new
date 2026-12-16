'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { EffectCoverflow, Autoplay } from 'swiper/modules';
import { useShop } from '../../context/ShopContext';
import { getImageVariant } from '../../lib/imageUrl';

const FALLBACK_IMAGES = [
  '/assets/img/fashion-2/category/cat-1.jpg',
  '/assets/img/fashion-2/category/cat-2.jpg',
  '/assets/img/fashion-2/category/cat-3.jpg',
  '/assets/img/fashion-2/category/cat-4.jpg',
  '/assets/img/fashion-2/category/cat-5.jpg',
];

export const CategorySlider: React.FC = () => {
  const { categories, navigateToCategory } = useShop();
  const [isLoaded, setIsLoaded] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  const sliderCategories = useMemo(() => {
    const activeCategories = categories.filter((c) => c.status !== 'Inactive');

    const mapped = activeCategories.map((c, idx) => ({
      id: c.id,
      title: c.name,
      categoryFilter: c.name,
      image: getImageVariant(c.image, 'listing') || FALLBACK_IMAGES[idx % FALLBACK_IMAGES.length],
    }));

    if (mapped.length === 0) return [];
    // Ensure enough slides for seamless Swiper coverflow loop
    const duplicated = [...mapped];
    while (duplicated.length < 6) {
      duplicated.push(...mapped);
    }
    return duplicated.length === mapped.length ? [...mapped, ...mapped] : duplicated;
  }, [categories]);

  useEffect(() => {
    const checkMobile = () => {
      // Mobile S, M, L typically <= 576px (or < 768px)
      setIsMobile(window.innerWidth < 768);
    };

    checkMobile();
    setIsLoaded(true);
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  return (
    <div id="categories" className="py-10 sm:py-14 bg-white overflow-hidden">
      {/* 100% Accurate Swiper 3D Coverflow matching Reference Website aqf-category-2-area */}
      <div className="w-full">
        {!isLoaded || sliderCategories.length === 0 ? (
          <div className="max-w-[1240px] mx-auto px-4 sm:px-6">
            <div className="w-full h-[460px] sm:h-[540px] md:h-[600px] bg-gray-100 rounded-xs animate-pulse flex items-center justify-center">
              <div className="w-32 h-6 bg-gray-200 rounded" />
            </div>
          </div>
        ) : (
          <Swiper
            key={`${isMobile ? 'mobile' : 'desktop'}-${sliderCategories.length}`}
            effect="coverflow"
            grabCursor={true}
            centeredSlides={true}
            loop={true}
            speed={isMobile ? 380 : 600}
            watchSlidesProgress={true}
            autoplay={{
              delay: isMobile ? 2400 : 3200,
              disableOnInteraction: false,
              pauseOnMouseEnter: true,
            }}
            coverflowEffect={{
              rotate: 0,
              stretch: 0,
              depth: isMobile ? 120 : 150,
              modifier: isMobile ? 1.6 : 2,
              slideShadows: false,
            }}
            modules={[EffectCoverflow, Autoplay]}
            breakpoints={{
              1400: {
                slidesPerView: 3,
              },
              1200: {
                slidesPerView: 3,
              },
              768: {
                slidesPerView: 2,
              },
              576: {
                slidesPerView: 2,
              },
              0: {
                slidesPerView: 1.15,
              },
            }}
            className="!py-6"
          >
            {sliderCategories.map((item, idx) => (
              <SwiperSlide key={`${item.id}-${idx}`}>
                <div
                  onClick={() => navigateToCategory(item.categoryFilter)}
                  className="group relative w-full h-[460px] sm:h-[540px] md:h-[600px] overflow-hidden shadow-[0_0_20px_rgba(20,20,20,0.14)] select-none cursor-pointer"
                >
                  {/* Image Container with Zoom on Hover */}
                  <div className="w-full h-full overflow-hidden">
                    <img
                      src={item.image}
                      alt={item.title}
                      onError={(e) => {
                        const fallback = FALLBACK_IMAGES[idx % FALLBACK_IMAGES.length];
                        if (e.currentTarget.src !== window.location.origin + fallback) {
                          e.currentTarget.src = fallback;
                        }
                      }}
                      className="w-full h-full object-cover object-center group-hover:scale-110 transition-transform duration-900 pointer-events-none"
                    />
                  </div>

                  {/* Constant Overlay matching .aqf-category-2-overlay::after rgba(0,0,0,0.24) */}
                  <div className="absolute inset-0 bg-black/25 pointer-events-none" />

                  {/* Content at Bottom matching .aqf-category-2-content: title + blur button */}
                  <div className="absolute inset-x-0 bottom-0 p-8 sm:p-12 flex flex-col items-center justify-end text-center z-10">
                    <h4 className="text-2xl sm:text-[38px] font-bold text-white! font-satoshi-bold mb-4 drop-shadow-sm leading-tight">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          navigateToCategory(item.categoryFilter);
                        }}
                        className="hover:text-[#F9F295] transition-colors cursor-pointer"
                      >
                        {item.title}
                      </button>
                    </h4>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        navigateToCategory(item.categoryFilter);
                      }}
                      className="inline-block border border-white/50 bg-black/10 hover:bg-white hover:text-[#141414] hover:border-white text-white backdrop-blur-[7px] text-xs font-bold uppercase tracking-wider py-3.5 px-8 transition-all duration-300 font-satoshi-bold cursor-pointer"
                    >
                      Shop Now
                    </button>
                  </div>
                </div>
              </SwiperSlide>
            ))}
          </Swiper>
        )}
      </div>
    </div>
  );
};
