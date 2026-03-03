import { useState, useEffect, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useFlowStore } from '../../store';
import './onboarding.css';

interface StepDef {
  /** CSS selector for the target element */
  target: string;
  /** i18n key for the title */
  titleKey: string;
  /** i18n key for the description */
  descKey: string;
}

const STEPS: StepDef[] = [
  { target: '.viewport', titleKey: 'onboarding.step1Title', descKey: 'onboarding.step1Desc' },
  { target: '.toolbar', titleKey: 'onboarding.step2Title', descKey: 'onboarding.step2Desc' },
  { target: '.shapes', titleKey: 'onboarding.step3Title', descKey: 'onboarding.step3Desc' },
  { target: '.panel', titleKey: 'onboarding.step4Title', descKey: 'onboarding.step4Desc' },
  { target: '.statusbar', titleKey: 'onboarding.step5Title', descKey: 'onboarding.step5Desc' },
];

export function OnboardingOverlay() {
  const { t } = useTranslation();
  const setOnboardingCompleted = useFlowStore((s) => s.setOnboardingCompleted);
  const setShapePanelOpen = useFlowStore((s) => s.setShapePanelOpen);
  const setPanelOpen = useFlowStore((s) => s.setPanelOpen);

  const [step, setStep] = useState(0);
  const [spotlightRect, setSpotlightRect] = useState<DOMRect | null>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  // Force panels open when onboarding starts
  useEffect(() => {
    setShapePanelOpen(true);
    setPanelOpen(true);
  }, [setShapePanelOpen, setPanelOpen]);

  // Update spotlight position when step changes
  useEffect(() => {
    const target = document.querySelector(STEPS[step].target);
    if (target) {
      setSpotlightRect(target.getBoundingClientRect());
    } else {
      setSpotlightRect(null);
    }
  }, [step]);

  // Also update on resize
  useEffect(() => {
    const handleResize = () => {
      const target = document.querySelector(STEPS[step].target);
      if (target) {
        setSpotlightRect(target.getBoundingClientRect());
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [step]);

  const finish = useCallback(() => {
    setOnboardingCompleted(true);
  }, [setOnboardingCompleted]);

  const next = useCallback(() => {
    if (step < STEPS.length - 1) {
      setStep(step + 1);
    } else {
      finish();
    }
  }, [step, finish]);

  const prev = useCallback(() => {
    if (step > 0) setStep(step - 1);
  }, [step]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        finish();
      } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        next();
      } else if (e.key === 'ArrowLeft') {
        prev();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [next, prev, finish]);

  const currentStep = STEPS[step];

  // Calculate card position relative to spotlight
  const cardStyle: React.CSSProperties = {};
  if (spotlightRect) {
    const margin = 16;
    const cardWidth = 320;
    // Position card to the right of the target if there's space, otherwise below
    if (spotlightRect.right + margin + cardWidth < window.innerWidth) {
      cardStyle.left = spotlightRect.right + margin;
      cardStyle.top = Math.max(margin, spotlightRect.top);
    } else if (spotlightRect.left - margin - cardWidth > 0) {
      cardStyle.left = spotlightRect.left - margin - cardWidth;
      cardStyle.top = Math.max(margin, spotlightRect.top);
    } else {
      cardStyle.left = Math.max(margin, spotlightRect.left);
      cardStyle.top = spotlightRect.bottom + margin;
    }
  }

  const handleOverlayClick = useCallback(
    (e: React.MouseEvent) => {
      // 点击遮罩背景区域（非卡片）时直接关闭 onboarding
      if (e.target === overlayRef.current) {
        finish();
      }
    },
    [finish],
  );

  return (
    <div className="onboarding-overlay" ref={overlayRef} onClick={handleOverlayClick}>
      {/* Semi-transparent backdrop with spotlight cutout */}
      {spotlightRect ? (
        <div
          className="onboarding-spotlight"
          style={{
            top: spotlightRect.top - 4,
            left: spotlightRect.left - 4,
            width: spotlightRect.width + 8,
            height: spotlightRect.height + 8,
          }}
        />
      ) : (
        // 目标元素不存在时，渲染全屏半透明遮罩作为兜底
        <div className="onboarding-backdrop" />
      )}

      {/* Instruction card */}
      <div className="onboarding-card" style={cardStyle}>
        <div className="onboarding-card__step">
          {step + 1} / {STEPS.length}
        </div>
        <h3 className="onboarding-card__title">{t(currentStep.titleKey)}</h3>
        <p className="onboarding-card__desc">{t(currentStep.descKey)}</p>
        <div className="onboarding-card__actions">
          <button className="onboarding-card__skip" onClick={finish}>
            {t('onboarding.skip')}
          </button>
          <div className="onboarding-card__nav">
            {step > 0 && (
              <button className="onboarding-card__prev" onClick={prev}>
                {t('onboarding.prev')}
              </button>
            )}
            <button className="onboarding-card__next" onClick={next}>
              {step < STEPS.length - 1 ? t('onboarding.next') : t('onboarding.finish')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
