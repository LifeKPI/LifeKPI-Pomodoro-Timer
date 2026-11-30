import { type ReactNode, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { MODAL_ANIMATION, MODAL_ANIMATION_MOBILE, MODAL_TRANSITION, MODAL_OVERLAY_TRANSITION } from '../lib/modalAnimation';

interface AnimatedModalProps {
  isOpen: boolean;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  overlayClassName?: string;
  isMobile?: boolean;
  zIndex?: number;
  onClickOutside?: boolean;
}

/** A single reusable modal shell: fade + scale in, Escape to close, click outside to close. */
export const AnimatedModal = ({
  isOpen,
  onClose,
  children,
  className = '',
  overlayClassName = '',
  isMobile = false,
  zIndex = 60,
  onClickOutside = true,
}: AnimatedModalProps) => {
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || !onClickOutside) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (modalRef.current && !modalRef.current.contains(event.target as Node)) onClose();
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, onClose, onClickOutside]);

  const animation = isMobile ? MODAL_ANIMATION_MOBILE : MODAL_ANIMATION;

  const modalContent = (
    <AnimatePresence mode="wait">
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={MODAL_OVERLAY_TRANSITION}
          className={`fixed inset-0 flex items-center justify-center bg-slate-900/70 p-3 ${overlayClassName}`}
          style={{
            zIndex,
            position: 'fixed',
            isolation: 'isolate',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            width: '100vw',
            height: '100vh',
          }}
        >
          <motion.div
            ref={modalRef}
            initial={animation.initial}
            animate={animation.animate}
            exit={animation.exit}
            transition={MODAL_TRANSITION}
            className={className}
            onClick={(e) => e.stopPropagation()}
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return createPortal(modalContent, document.body);
};

export default AnimatedModal;
