import { describe, expect, it } from 'vitest';
import {
  analyzeLanguageInput,
  extractMultilingualLeadFields,
} from '../server/mmi';
import { generateDeterministicDemoReply } from '../server/guardrails';
import { createDefaultAgentConfig } from '../src/lib/defaults';

describe('MyMark Multilingual Intelligence (MMI) — 6 Languages & 5 Code-Mixed Patterns', () => {
  const config = createDefaultAgentConfig('mmi_test_owner');

  it('detects all 6 primary languages in native script accurately', () => {
    expect(analyzeLanguageInput({ originalText: 'I need a personal loan for ₹5 lakh.' }).primaryLanguage).toBe('en');
    expect(analyzeLanguageInput({ originalText: 'मुझे personal loan चाहिए 5 लाख का।' }).primaryLanguage).toBe('hi');
    expect(analyzeLanguageInput({ originalText: 'నాకు personal loan కావాలి.' }).primaryLanguage).toBe('te');
    expect(analyzeLanguageInput({ originalText: 'எனக்கு personal loan தேவை.' }).primaryLanguage).toBe('ta');
    expect(analyzeLanguageInput({ originalText: 'ನನಗೆ personal loan ಬೇಕು.' }).primaryLanguage).toBe('kn');
    expect(analyzeLanguageInput({ originalText: 'എനിക്ക് personal loan വേണം.' }).primaryLanguage).toBe('ml');
  });

  it('detects all 5 Indian code-mixed Romanised styles accurately', () => {
    const hinglish = analyzeLanguageInput({ originalText: 'Mujhe 5 lakh personal loan chahiye, EMI kitna hoga?' });
    expect(hinglish.primaryLanguage).toBe('hi');
    expect(hinglish.communicationStyle).toBe('hinglish');

    const tenglish = analyzeLanguageInput({ originalText: 'Naku 3 lakh personal loan kavali, EMI entha avutundi?' });
    expect(tenglish.primaryLanguage).toBe('te');
    expect(tenglish.communicationStyle).toBe('tenglish');

    const tanglish = analyzeLanguageInput({ originalText: 'Enakku 2 lakh personal loan venum, interest rate sollunga.' });
    expect(tanglish.primaryLanguage).toBe('ta');
    expect(tanglish.communicationStyle).toBe('tanglish');

    const kanglish = analyzeLanguageInput({ originalText: 'Nange 4 lakh personal loan beku, salary 60k ide.' });
    expect(kanglish.primaryLanguage).toBe('kn');
    expect(kanglish.communicationStyle).toBe('kanglish');

    const manglish = analyzeLanguageInput({ originalText: 'Enikku 2 lakh personal loan venam, EMI ethra aakum?' });
    expect(manglish.primaryLanguage).toBe('ml');
    expect(manglish.communicationStyle).toBe('manglish');
  });

  it('supports mid-conversation language switching without losing lead context (Telugu -> English -> Tenglish)', () => {
    // Turn 1: Telugu native script
    const turn1 = generateDeterministicDemoReply(
      'నాకు 3 lakh personal loan కావాలి, home improvement కోసం.',
      config,
      {}
    );
    expect(turn1.language.primaryLanguage).toBe('te');
    expect(turn1.language.preferredResponseLanguage).toBe('te');
    expect(turn1.extractedFields.requestedAmount).toMatch(/3 lakh/i);
    expect(turn1.extractedFields.purpose).toBe('Home improvement');
    expect(turn1.originalMessage).toBe('నాకు 3 lakh personal loan కావాలి, home improvement కోసం.');

    // Turn 2: Switch to English mid-conversation
    const turn2 = generateDeterministicDemoReply(
      'Can you explain the interest rate in English?',
      config,
      turn1.extractedFields,
      {
        previousLanguage: turn1.language.preferredResponseLanguage,
        previousStyle: turn1.language.communicationStyle,
      }
    );
    expect(turn2.language.preferredResponseLanguage).toBe('en');
    expect(turn2.language.languageSwitched).toBe(true);
    expect(turn2.extractedFields.requestedAmount).toMatch(/3 lakh/i);
    expect(turn2.extractedFields.purpose).toBe('Home improvement');
    expect(turn2.handoffRequested).toBe(true);

    // Turn 3: Switch to Tenglish while retaining prior context
    const turn3 = generateDeterministicDemoReply(
      'EMI entha avutundi? Nenu salaried, salary 65k.',
      config,
      turn2.extractedFields,
      {
        previousLanguage: turn2.language.preferredResponseLanguage,
        previousStyle: turn2.language.communicationStyle,
      }
    );
    expect(turn3.language.primaryLanguage).toBe('te');
    expect(turn3.language.communicationStyle).toBe('tenglish');
    expect(turn3.extractedFields.requestedAmount).toMatch(/3 lakh/i);
    expect(turn3.extractedFields.employmentType).toBe('Salaried');
    expect(turn3.extractedFields.monthlyIncomeBand).toMatch(/65k/i);
  });

  it('respects explicit customer language override over automatic detection', () => {
    const analysis = analyzeLanguageInput({
      originalText: 'I want to know about personal loan eligibility.',
      explicitPreference: 'ta',
    });
    expect(analysis.primaryLanguage).toBe('en');
    expect(analysis.preferredResponseLanguage).toBe('ta');
    expect(analysis.explicitOverrideApplied).toBe(true);
  });

  it('enforces multilingual opt-outs across all regional languages and Romanised forms', () => {
    const refusals = [
      'Mujhe loan nahi chahiye, band karo.',
      'Naku personal loan vaddu, stop contacting me.',
      'எனக்கு loan வேண்டாம்.',
      'Nanage loan beda.',
      'Enikku personal loan venda.',
    ];
    for (const msg of refusals) {
      const turn = generateDeterministicDemoReply(msg, config, {});
      expect(turn.qualificationStatus).toBe('opted_out');
      expect(turn.disposition).toBe('closed_opted_out');
      expect(turn.followUpRequired).toBe(false);
      expect(turn.guardrailTriggered).toBe(true);
    }
  });

  it('asks a concise clarification question on ambiguous/garbled input and never invents data', () => {
    const turn = generateDeterministicDemoReply('??? 123', config, {});
    expect(turn.language.needsClarification).toBe(true);
    expect(turn.extractedFields.requestedAmount).toBeUndefined();
    expect(turn.extractedFields.purpose).toBeUndefined();
    expect(turn.qualificationStatus).not.toBe('qualified');
  });

  it('extracts consistent language-independent lead fields across regional expressions', () => {
    const fields = extractMultilingualLeadFields(
      'Mera naam Vikram Verma hai. Mujhe ₹6.5 lakh personal loan chahiye wedding ke liye, salaried salary 85k, within 30 days. Email vikram@example.com'
    );
    expect(fields.customerName).toBe('Vikram Verma');
    expect(fields.requestedAmount).toMatch(/6\.5 lakh/i);
    expect(fields.purpose).toBe('Wedding / family event');
    expect(fields.employmentType).toBe('Salaried');
    expect(fields.monthlyIncomeBand).toMatch(/85k/i);
    expect(fields.timeline).toBe('Within 30 days');
    expect(fields.contactDetails).toBe('vikram@example.com');
  });

  it('extracts loan amounts and salaries written in native Indic scripts (DEF-003)', () => {
    const teFields = extractMultilingualLeadFields('నమస్కారం, నాకు 3 లక్షల పర్సనల్ లోన్ కావాలి. నా జీతం 65000.');
    expect(teFields.requestedAmount).toBe('3 లక్షల');
    expect(teFields.monthlyIncomeBand).toBe('65000');

    const hiFields = extractMultilingualLeadFields('मुझे 4 लाख का पर्सनल लोन चाहिए। मेरी सैलरी 70000 रुपये है।');
    expect(hiFields.requestedAmount).toBe('4 लाख');
    expect(hiFields.monthlyIncomeBand).toBe('70000');

    const taFields = extractMultilingualLeadFields('எனக்கு 2 லட்சம் பர்சனல் லோன் வேண்டும். என் சம்பளம் 50000.');
    expect(taFields.requestedAmount).toBe('2 லட்சம்');
    expect(taFields.monthlyIncomeBand).toBe('50000');

    const knFields = extractMultilingualLeadFields('ನನಗೆ 5 ಲಕ್ಷ ಪರ್ಸನಲ್ ಲೋನ್ ಬೇಕು. ನನ್ನ ಸಂಬಳ 80000.');
    expect(knFields.requestedAmount).toBe('5 ಲಕ್ಷ');
    expect(knFields.monthlyIncomeBand).toBe('80000');

    const mlFields = extractMultilingualLeadFields('എനിക്ക് 3 ലക്ഷം പേഴ്സണൽ ലോൺ വേണം. എന്റെ ശമ്പളം 60000.');
    expect(mlFields.requestedAmount).toBe('3 ലക്ഷം');
    expect(mlFields.monthlyIncomeBand).toBe('60000');
  });
});
