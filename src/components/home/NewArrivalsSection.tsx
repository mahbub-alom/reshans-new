import React, { useState, useMemo } from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Controller, Autoplay, Navigation } from 'swiper/modules';
import type { Swiper as SwiperType } from 'swiper';
import { ChevronLeft, ChevronRight, Eye, Star, X, ArrowRight, Minus, Plus } from 'lucide-react';
import { useShop } from '../../context/ShopContext';
import { CartItem, LookbookProduct, LookbookSet, Product } from '../../types';
import { getImageVariant } from '../../lib/imageUrl';
import { DEFAULT_ARRIVAL_SETS } from '../../data/lookbookDefaults';

const toCartProduct = (item: LookbookProduct, lookbookTitle: string): Product => ({
  id: item.id,
  name: item.name,
  category: lookbookTitle || 'Shop This Look',
  price: Number(item.price),
  originalPrice: item.originalPrice ? Number(item.originalPrice) : undefined,
  discount: item.badge,
  rating: item.rating || 5,
  reviewsCount: 1,
  frontImage: item.image,
  backImage: item.image,
  description: item.description || `${item.name} — Part of ${lookbookTitle} combo.`,
  sizes: item.sizes && item.sizes.length > 0 ? item.sizes : ['S', 'M', 'L', 'XL'],
  colors: [{ name: 'Combo Look', hex: '#093624', image: item.image }],
  inStock: true,
  isNewArrival: true,
});

export const NewArrivalsSection: React.FC = () => {
  const { lookbookSets, startComboCheckout, formatPrice } = useShop();

  const activeSets = useMemo(() => {
    const dbActive = lookbookSets.filter((s) => s.isActive && s.products && s.products.length === 2);
    return dbActive.length > 0 ? dbActive : DEFAULT_ARRIVAL_SETS;
  }, [lookbookSets]);

  const [firstSwiper, setFirstSwiper] = useState<SwiperType | null>(null);
  const [secondSwiper, setSecondSwiper] = useState<SwiperType | null>(null);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);

  // Popup Details state (only popup details — no details page, no cart, no wishlist)
  const [popupState, setPopupState] = useState<{
    set: LookbookSet;
    product: LookbookProduct;
  } | null>(null);
  const [selectedSizes, setSelectedSizes] = useState<Record<string, string>>({});
  const [comboQuantity, setComboQuantity] = useState(1);

  const canLoop = activeSets.length > 1;
  const currentSet = activeSets[activeSlideIndex % activeSets.length] || activeSets[0];

  const handlePrev = () => {
    secondSwiper?.slidePrev();
  };

  const handleNext = () => {
    secondSwiper?.slideNext();
  };

  const handleShopCombo = (set: LookbookSet) => {
    const safeQty = Math.max(1, comboQuantity);
    const comboCartItems: CartItem[] = set.products.map((prod) => ({
      product: toCartProduct(prod, set.lookbookTitle),
      quantity: safeQty,
      selectedColor: 'Combo Look',
      selectedSize: selectedSizes[prod.id] || prod.sizes?.[0] || 'M',
    }));
    setPopupState(null);
    startComboCheckout(comboCartItems);
  };

  return (
    <section id="arrivals" className="pt-20 sm:pt-28 pb-16 sm:pb-24 bg-white overflow-hidden">
      <div className="max-w-[1180px] mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Left Column: Synchronized Lookbook Outfit Swiper */}
          <div className="lg:col-span-5 block bg-[#f1f0ee] relative overflow-hidden h-[420px] sm:h-[520px] lg:h-[620px]">
            <Swiper
              key={`left-${activeSets.length}`}
              onSwiper={setFirstSwiper}
              controller={{ control: secondSwiper }}
              modules={[Controller]}
              loop={canLoop}
              speed={900}
              allowTouchMove={true}
              className="h-full w-full"
            >
              {activeSets.map((set) => (
                <SwiperSlide key={`lookbook-${set.id}`} className="h-full w-full">
                  <div className="relative h-full w-full select-none">
                    <img
                      src={getImageVariant(set.lookbookImg, 'listing')}
                      alt={set.lookbookTitle}
                      className="w-full h-full object-cover object-top"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent pointer-events-none" />
                    <div className="absolute bottom-6 left-6 right-6 text-white z-10 pointer-events-none">
                      <h4 className="text-xl text-white! font-bold font-satoshi-bold drop-shadow-xs">
                        {set.lookbookTitle}
                      </h4>
                    </div>
                  </div>
                </SwiperSlide>
              ))}
            </Swiper>
          </div>

          {/* Right Column: Title Box, 2-Product Combo Carousel, Navigation, and Direct Combo Shop Now */}
          <div className="lg:col-span-7 bg-white p-6 sm:p-10 lg:p-12 flex flex-col justify-between relative">
            <div className="relative text-center mb-8">
              <span className="text-xs font-medium uppercase tracking-widest text-[#6D6868] block mb-1 font-satoshi-med">
                New Arrivals
              </span>
              <h4 className="text-2xl sm:text-3xl lg:text-[36px] font-bold text-[#141414] font-satoshi-bold">
                Shop this look
              </h4>

              {canLoop && (
                <div className="absolute right-0 top-1/2 -translate-y-1/2 hidden sm:flex items-center gap-1.5 z-10">
                  <button
                    onClick={handlePrev}
                    aria-label="Previous look"
                    className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-[#141414] hover:bg-[#093624] hover:text-[#F9F295] hover:border-[#093624] transition-colors cursor-pointer shadow-2xs active:scale-95"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    onClick={handleNext}
                    aria-label="Next look"
                    className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-[#141414] hover:bg-[#093624] hover:text-[#F9F295] hover:border-[#093624] transition-colors cursor-pointer shadow-2xs active:scale-95"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              )}
            </div>

            {/* Synchronized 2-Product Combo Carousel */}
            <div className="w-full">
              <Swiper
                key={`right-${activeSets.length}`}
                onSwiper={setSecondSwiper}
                onSlideChange={(swiper) => setActiveSlideIndex(swiper.realIndex)}
                controller={{ control: firstSwiper }}
                modules={[Controller, Autoplay, Navigation]}
                loop={canLoop}
                speed={900}
                allowTouchMove={true}
                autoplay={
                  canLoop
                    ? {
                        delay: 4000,
                        disableOnInteraction: false,
                        pauseOnMouseEnter: true,
                      }
                    : false
                }
                className="w-full"
              >
                {activeSets.map((set) => (
                  <SwiperSlide key={`prod-set-${set.id}`}>
                    <div className="grid grid-cols-2 gap-4 sm:gap-6 py-2">
                      {set.products.map((prod) => (
                        <div
                          key={prod.id}
                          onClick={() => setPopupState({ set, product: prod })}
                          className="group relative flex flex-col bg-white rounded-xs overflow-hidden border border-gray-100 p-2.5 sm:p-3 shadow-2xs hover:shadow-md transition-all duration-300 cursor-pointer"
                        >
                          {/* Product Image (opens Popup Details — no details page) */}
                          <div className="relative aspect-[3/4] w-full overflow-hidden bg-gray-100 rounded-xs mb-3">
                            <img
                              src={getImageVariant(prod.image, 'listing')}
                              alt={prod.name}
                              className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
                            />

                            {prod.badge && (
                              <span className="absolute top-2.5 left-2.5 z-10 text-[10px] font-bold uppercase tracking-wider py-0.5 px-2 bg-[#093624] text-[#F9F295] rounded-xs font-satoshi-bold pointer-events-none">
                                {prod.badge}
                              </span>
                            )}

                            {/* Only Popup Details (Eye) Action — no Cart, no Wishlist */}
                            <div className="absolute right-2 top-2 flex flex-col gap-1.5 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity duration-300 z-10">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  setPopupState({ set, product: prod });
                                }}
                                aria-label="View popup details"
                                className="w-8 h-8 rounded-full bg-white text-[#141414] hover:bg-[#093624] hover:text-[#F9F295] flex items-center justify-center shadow-md transition-colors cursor-pointer"
                              >
                                <Eye size={14} />
                              </button>
                            </div>
                          </div>

                          {/* Product Title & Price */}
                          <div className="text-center flex flex-col items-center">
                            <div className="flex items-center gap-0.5 mb-1.5 text-[#093624]">
                              {[...Array(5)].map((_, i) => (
                                <Star key={i} size={11} className="fill-[#093624] text-[#093624]" />
                              ))}
                            </div>

                            <span className="text-xs sm:text-sm font-semibold text-[#141414] line-clamp-1 font-satoshi-bold mb-1 group-hover:text-[#093624] transition-colors block">
                              {prod.name}
                            </span>

                            <div className="flex items-center gap-2">
                              {prod.originalPrice && (
                                <span className="text-xs text-gray-400 line-through font-satoshi">
                                  {formatPrice(prod.originalPrice)}
                                </span>
                              )}
                              <span className="text-xs sm:text-sm font-bold text-[#093624] font-satoshi-bold">
                                {formatPrice(prod.price)}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </SwiperSlide>
                ))}
              </Swiper>
            </div>

            {canLoop && (
              <div className="flex sm:hidden justify-center items-center gap-3 mt-4">
                <button
                  onClick={handlePrev}
                  aria-label="Previous look"
                  className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-[#141414] hover:bg-[#093624] hover:text-[#F9F295] transition-colors shadow-2xs"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  onClick={handleNext}
                  aria-label="Next look"
                  className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-[#141414] hover:bg-[#093624] hover:text-[#F9F295] transition-colors shadow-2xs"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            )}

            {/* Bottom Centered Combo Quantity & "Shop Now" Button -> Direct Combo Checkout */}
            <div className="mt-6 sm:mt-8 flex flex-wrap items-center justify-center gap-3">
              <div className="inline-flex items-center border border-[#D5D2D0] rounded-xs bg-[#F9F9F9] h-[44px]">
                <span className="px-3 text-[11px] font-satoshi-bold uppercase tracking-wider text-[#6D6868] border-r border-[#EBEBEB]">
                  Combo Qty
                </span>
                <button
                  type="button"
                  onClick={() => setComboQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease combo quantity"
                  className="px-2.5 h-full flex items-center justify-center text-[#141414] hover:text-[#093624] cursor-pointer"
                >
                  <Minus size={13} />
                </button>
                <span className="w-7 text-center text-xs font-satoshi-bold text-[#141414] tabular-nums">
                  {comboQuantity}
                </span>
                <button
                  type="button"
                  onClick={() => setComboQuantity((q) => q + 1)}
                  aria-label="Increase combo quantity"
                  className="px-2.5 h-full flex items-center justify-center text-[#141414] hover:text-[#093624] cursor-pointer"
                >
                  <Plus size={13} />
                </button>
              </div>

              <button
                type="button"
                onClick={() => handleShopCombo(currentSet)}
                className="inline-block border border-[#D5D2D0] hover:border-[#093624] hover:bg-[#093624] text-[#141414] hover:text-[#F9F295] font-satoshi-bold text-xs uppercase tracking-wider py-3.5 px-12 rounded-xs transition-colors shadow-xs cursor-pointer"
              >
                Shop Now
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Popup Details Modal (No Details Page, No Add to Cart, No Wishlist — Direct Combo Checkout) */}
      {popupState && (() => {
        const { set, product } = popupState;
        const sizes = product.sizes && product.sizes.length > 0 ? product.sizes : ['S', 'M', 'L', 'XL'];
        const activeSize = selectedSizes[product.id] || sizes[0] || 'M';
        const comboTotal = set.products.reduce((sum, p) => sum + (Number(p.price) || 0), 0);
        const partner = set.products.find((p) => p.id !== product.id);

        return (
          <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4">
            <div
              onClick={() => setPopupState(null)}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            />
            <div className="relative bg-white rounded-xs max-w-2xl w-full p-6 sm:p-8 shadow-2xl z-10 border border-gray-100 font-satoshi animate-in fade-in zoom-in-95 duration-150">
              <button
                type="button"
                onClick={() => setPopupState(null)}
                aria-label="Close popup"
                className="absolute top-4 right-4 w-8 h-8 rounded-full bg-gray-100 hover:bg-[#093624] hover:text-[#F9F295] flex items-center justify-center text-[#141414] transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-start">
                <div className="sm:col-span-5 aspect-[3/4] bg-gray-100 rounded-xs overflow-hidden border border-gray-100">
                  <img
                    src={getImageVariant(product.image, 'detail')}
                    alt={product.name}
                    className="w-full h-full object-cover object-top"
                  />
                </div>

                <div className="sm:col-span-7 flex flex-col justify-between space-y-4">
                  <div>
                    <span className="text-[11px] font-satoshi-bold uppercase tracking-widest text-[#093624] block mb-1">
                      {set.lookbookTitle}
                    </span>
                    <h3 className="text-xl font-bold font-satoshi-bold text-[#141414] mb-2">
                      {product.name}
                    </h3>

                    <div className="flex items-center gap-2.5 mb-3">
                      <span className="text-lg font-bold font-satoshi-bold text-[#093624]">
                        {formatPrice(product.price)}
                      </span>
                      {product.originalPrice && (
                        <span className="text-sm text-gray-400 line-through">
                          {formatPrice(product.originalPrice)}
                        </span>
                      )}
                      {product.badge && (
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 bg-[#093624] text-[#F9F295] rounded-xs">
                          {product.badge}
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-gray-600 leading-relaxed mb-4">
                      {product.description || `${product.name} — Exclusive combo look piece.`}
                    </p>

                    {/* Size Selector */}
                    <div className="mb-4">
                      <span className="block text-[11px] font-satoshi-bold uppercase tracking-wider text-[#141414] mb-1.5">
                        Size: <strong className="text-[#093624]">{activeSize}</strong>
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {sizes.map((sz) => (
                          <button
                            key={sz}
                            type="button"
                            onClick={() =>
                              setSelectedSizes((prev) => ({ ...prev, [product.id]: sz }))
                            }
                            className={`px-3 py-1 text-xs font-satoshi-bold border rounded-xs cursor-pointer transition-colors ${
                              activeSize === sz
                                ? 'bg-[#093624] text-[#F9F295] border-[#093624]'
                                : 'bg-white text-gray-700 border-gray-300 hover:border-[#093624]'
                            }`}
                          >
                            {sz}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Paired Combo Summary + Combo Quantity */}
                    {partner && (
                      <div className="p-3 bg-[#F9F9F9] border border-[#EBEBEB] rounded-xs space-y-2.5">
                        <div className="flex items-center gap-3">
                          <img
                            src={getImageVariant(partner.image, 'thumbnail')}
                            alt={partner.name}
                            className="w-10 h-12 object-cover rounded-xs border border-gray-200 shrink-0"
                          />
                          <div className="min-w-0 flex-1 text-xs">
                            <div className="text-[10px] uppercase tracking-wider text-gray-500 font-satoshi-bold">
                              Combo Includes Both Items
                            </div>
                            <div className="font-satoshi-bold text-[#141414] truncate">
                              {product.name} + {partner.name}
                            </div>
                            <div className="font-satoshi-bold text-[#093624]">
                              Combo Total ({comboQuantity}x): {formatPrice(comboTotal * comboQuantity)}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-gray-200/70">
                          <span className="text-[11px] font-satoshi-bold uppercase tracking-wider text-[#141414]">
                            Combo Quantity
                          </span>
                          <div className="inline-flex items-center border border-gray-300 rounded-xs bg-white h-8">
                            <button
                              type="button"
                              onClick={() => setComboQuantity((q) => Math.max(1, q - 1))}
                              aria-label="Decrease combo quantity"
                              className="px-2.5 h-full flex items-center justify-center text-[#141414] hover:text-[#093624] cursor-pointer"
                            >
                              <Minus size={12} />
                            </button>
                            <span className="w-8 text-center text-xs font-satoshi-bold text-[#141414] tabular-nums">
                              {comboQuantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => setComboQuantity((q) => q + 1)}
                              aria-label="Increase combo quantity"
                              className="px-2.5 h-full flex items-center justify-center text-[#141414] hover:text-[#093624] cursor-pointer"
                            >
                              <Plus size={12} />
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Direct Combo Checkout Button */}
                  <button
                    type="button"
                    onClick={() => handleShopCombo(set)}
                    className="w-full py-3.5 bg-[#093624] hover:bg-[#052216] text-[#F9F295] text-xs font-satoshi-bold uppercase tracking-wider rounded-xs flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-sm"
                  >
                    <span>Shop Now (Order Combo)</span>
                    <ArrowRight size={15} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </section>
  );
};
