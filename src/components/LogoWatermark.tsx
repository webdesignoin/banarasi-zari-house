/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

interface LogoWatermarkProps {
  className?: string;
}

/**
 * Non-transparent brand emblem anchored to the bottom-right corner of saree images
 * using the same proportional ratio as the zoomed ProductDetail lightbox
 * (35px right & bottom margin and 56px emblem on a 506×675 portrait frame -> right 7%, bottom 5.2%, width 11%).
 */
export default function LogoWatermark({ className = "" }: LogoWatermarkProps) {
  return (
    <img
      src="/bzh_emblem_transparent.png"
      alt="Banarasi Zari House"
      aria-hidden="true"
      draggable={false}
      className={`absolute bottom-[5.2%] right-[7%] w-[11%] aspect-square rounded-full bg-[#1C050E] p-[0.75%] border border-[#C5A880]/60 shadow-[0_4px_14px_rgba(0,0,0,0.55)] object-contain opacity-100 pointer-events-none select-none z-[5] ${className}`}
    />
  );
}
