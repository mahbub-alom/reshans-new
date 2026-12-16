'use client';

import React, { useMemo } from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Autoplay, Navigation } from 'swiper/modules';
import { SHOPGRAM_IMAGES } from '../../data/products';
import { useShop } from '../../context/ShopContext';
import { Share2, ExternalLink, ChevronLeft, ChevronRight } from 'lucide-react';
import { getImageVariant } from '../../lib/imageUrl';

export const ShopgramSection: React.FC = () => {
  const { shopgramItems, settings } = useShop();

  const defaultSocialUrl = settings.instagram || 'https://www.instagram.com/reshansclothing/';

  const activeItems = useMemo(() => {
    const dbActive = shopgramItems.filter((it) => it.isActive);
    if (dbActive.length > 0) return dbActive;
    return SHOPGRAM_IMAGES.map((img, idx) => ({
      id: `sg-fallback-${idx}`,
      image: img,
      socialUrl: defaultSocialUrl,
      caption: 'Follow on Instagram',
      isActive: true,
    }));
  }, [shopgramItems, defaultSocialUrl]);

  const canLoop = activeItems.length > 5;

  return (
    <section className="py-8 bg-white border-t border-gray-100 overflow-hidden select-none">
      <div
        data-aos="fade-up"
        data-aos-duration="600"
        className="max-w-[1400px] mx-auto px-4 relative text-center mb-6"
      >
        <span className="text-xs font-bold uppercase tracking-widest text-[#093624] block mb-1 font-satoshi-bold">
          Follow Along
        </span>
        <a
          href={defaultSocialUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block text-xl sm:text-2xl font-bold text-[#141414] hover:text-[#093624] transition-colors font-satoshi-bold"
        >
          @Reshans_Clothing
        </a>

        {/* Slider Navigation Arrows */}
        <div className="hidden sm:flex items-center gap-1.5 absolute right-4 top-1/2 -translate-y-1/2">
          <button
            type="button"
            aria-label="Previous post"
            className="shopgram-prev w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-[#141414] hover:bg-[#093624] hover:text-[#F9F295] hover:border-[#093624] transition-colors cursor-pointer"
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            aria-label="Next post"
            className="shopgram-next w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-[#141414] hover:bg-[#093624] hover:text-[#F9F295] hover:border-[#093624] transition-colors cursor-pointer"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {/* Responsive Slider for Shopgram Posts */}
      <div className="w-full">
        <Swiper
          key={`shopgram-${activeItems.length}`}
          modules={[Autoplay, Navigation]}
          navigation={{
            prevEl: '.shopgram-prev',
            nextEl: '.shopgram-next',
          }}
          loop={canLoop}
          speed={600}
          spaceBetween={0}
          preventClicks={true}
          preventClicksPropagation={true}
          autoplay={{
            delay: 3500,
            disableOnInteraction: false,
            pauseOnMouseEnter: true,
          }}
          breakpoints={{
            1280: { slidesPerView: Math.min(6, Math.max(1, activeItems.length)) },
            1024: { slidesPerView: Math.min(5, Math.max(1, activeItems.length)) },
            768: { slidesPerView: Math.min(3, Math.max(1, activeItems.length)) },
            0: { slidesPerView: Math.min(2, Math.max(1, activeItems.length)) },
          }}
          className="w-full"
        >
          {activeItems.map((item, idx) => (
            <SwiperSlide key={item.id}>
              <div className="group flex flex-col bg-white border-r border-gray-100">
                <a
                  href={item.socialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="relative aspect-square w-full overflow-hidden bg-gray-100 cursor-pointer block"
                >
                  <img
                    src={getImageVariant(item.image, 'listing')}
                    alt={item.caption || `Reshans Shopgram feed ${idx + 1}`}
                    draggable={false}
                    className="w-full h-full object-cover object-center group-hover:scale-108 transition-transform duration-500 select-none"
                  />

                  {/* Dark Hover Overlay */}
                  <div className="absolute inset-0 bg-[#093624]/60 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col items-center justify-center text-white p-4 pointer-events-none">
                    <div className="w-12 h-12 rounded-full bg-white/20 backdrop-blur-xs flex items-center justify-center mb-2 transform scale-75 group-hover:scale-100 transition-transform duration-300">
                      <Share2 size={22} className="text-[#F9F295]" />
                    </div>
                    <span className="text-xs font-bold tracking-wider uppercase text-[#F9F295] font-satoshi-bold text-center">
                      {item.caption || 'View Social Post'}
                    </span>
                  </div>
                </a>


              </div>
            </SwiperSlide>
          ))}
        </Swiper>
      </div>
    </section>
  );
};
