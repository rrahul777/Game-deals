/**
 * @file src/views/components/sections/faq.section.jsx
 * @description Collapsible 4-item FAQ accordion covering delivery, Lalitpur store location, payments, and genuine products.
 * @layer View
 * @usedBy HomePage.
 */

import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { getFaqsSync } from '../../../services/product.service.js';
import { AccordionPanel } from '../common/accordion-panel.view.jsx';
import { GameDealsCopy } from '../common/gamedeals-logo.view.jsx';
import { Icon } from '../common/icon.view.jsx';

/**
 * Renders the Home page FAQ accordion section.
 * @returns {JSX.Element} FAQ section.
 */
export function FaqSection() {
  const faqs = getFaqsSync();
  const [openId, setOpenId] = useState(faqs[0]?.id || '');

  return (
    <section className="py-12 md:py-16">
      <div className="dt-container grid gap-8 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-4">
          <p className="text-xs font-semibold uppercase tracking-widest text-signal-text">
            Quick Answers
          </p>
          <h2 data-scroll-heading className="font-heading text-text">
            Good Questions. Clear Answers.
          </h2>
          <p className="text-sm text-text-muted">
            Everything you need to know about ordering, testing, and picking up gaming hardware in
            Nepal.
          </p>
        </div>

        <div className="space-y-3 lg:col-span-8">
          {faqs.map((faq) => {
            const isOpen = openId === faq.id;
            const panelId = `faq-panel-${faq.id}`;
            return (
              <div key={faq.id} data-scroll-card className="dt-card overflow-hidden">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenId((prev) => (prev === faq.id ? '' : faq.id))}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                  >
                    <span className="font-heading text-base font-semibold text-text">
                      <GameDealsCopy text={faq.question} />
                    </span>
                    <Icon
                      icon={ChevronDown}
                      size="default"
                      className={`text-primary transition-transform duration-[var(--dur-medium)] ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      style={{ transitionTimingFunction: 'var(--ease-in-out)' }}
                    />
                  </button>
                  <AccordionPanel id={panelId} isOpen={isOpen}>
                    <div className="border-t border-border/70 px-5 py-4 text-sm leading-relaxed text-text-muted">
                      <GameDealsCopy text={faq.answer} />
                    </div>
                  </AccordionPanel>
                </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
