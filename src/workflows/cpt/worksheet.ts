import type { GuidedSection } from '../../types';
import { formatDateLong } from '../../utils/format';

/**
 * A preparation worksheet — not Cornell's form.
 *
 * Bridge cannot enumerate Cornell's official form fields, so questions are
 * marked `core` (the process cannot proceed without them) or `supporting`
 * (worth having ready, but Bridge does not claim Cornell requires them).
 */
export const CPT_WORKSHEET_SECTIONS: GuidedSection[] = [
  {
    id: 'academic-connection',
    title: 'Academic connection',
    description:
      'CPT exists because the work is part of your academic program. These answers are what your adviser reads first.',
    questions: [
      {
        id: 'academic-connection',
        label: 'How does this internship relate to your major?',
        helper: 'Two or three sentences in your own words is plenty.',
        type: 'textarea',
        required: true,
        necessity: 'core',
        needsAuthorityConfirmation: true,
        placeholder:
          'Example: The role uses the statistical modeling and data pipeline skills from my core Information Science coursework...',
        prefill: ({ internship }) => internship.roleDescription.trim() || null,
        prefillSource: 'your internship description',
        guidance: {
          whatItMeans:
            'A written explanation of why this specific job belongs to your specific field of study — not why it is a good opportunity in general.',
          whyNeeded:
            'CPT is training that is integral to your curriculum. Your adviser has to be able to see the link between the duties in your offer letter and the subject you study.',
          whereToFind:
            'Compare the duties section of your offer letter with the course descriptions in your program’s curriculum. Reuse their vocabulary.',
          authorityConfirmation:
            'Your academic adviser decides whether the connection is strong enough.',
        },
      },
      {
        id: 'course-or-requirement',
        label: 'Which course or program requirement is this internship tied to?',
        helper:
          'Some programs require registering for a specific course; others recognize the internship as a degree requirement.',
        type: 'text',
        required: true,
        necessity: 'core',
        needsAuthorityConfirmation: true,
        placeholder: 'Example: INFO 4998 — Practical Experience, or "not sure yet"',
        guidance: {
          whatItMeans:
            'The named course, credit, or program requirement that makes the internship part of your curriculum rather than a job on the side.',
          whyNeeded:
            'Most programs need the internship attached to something on your academic record before training can be authorized.',
          whereToFind:
            'Your program handbook, degree requirements page, or your department’s student services coordinator.',
          authorityConfirmation:
            'Your department confirms which course or requirement applies to you — do not guess on the official form.',
        },
      },
      {
        id: 'registering-for-credit',
        label: 'Will you register for academic credit for this internship?',
        type: 'radio',
        required: true,
        necessity: 'core',
        needsAuthorityConfirmation: true,
        options: [
          { value: 'yes', label: 'Yes' },
          { value: 'no', label: 'No' },
          { value: 'not-sure', label: 'Not sure yet' },
        ],
        guidance: {
          whatItMeans:
            'Whether the internship will appear on your transcript as enrolled credit for the term you are working.',
          whyNeeded:
            'Registration is often what documents the internship as curricular, and it can affect tuition and enrollment for that term.',
          whereToFind:
            'Your program handbook, or ask your department how students in your major usually register summer internships.',
          authorityConfirmation:
            '"Not sure yet" is a perfectly good answer here — flag it and bring it to your adviser.',
        },
      },
    ],
  },
  {
    id: 'eligibility-timing',
    title: 'Eligibility and timing',
    description:
      'Facts Cornell checks against your record. Bridge collects them so nothing surprises you later.',
    questions: [
      {
        id: 'semesters-completed',
        label: 'How many full-time semesters have you completed?',
        helper: 'Count completed terms only — not the one you are in now.',
        type: 'text',
        required: true,
        necessity: 'core',
        needsAuthorityConfirmation: true,
        prefill: ({ profile }) => profile.fullTimeSemestersCompleted || null,
        prefillSource: 'your profile',
        guidance: {
          whatItMeans:
            'The number of academic terms you have finished while enrolled full time in your current program.',
          whyNeeded:
            'F-1 students are generally expected to have completed a period of full-time enrollment before CPT. Programs differ, and some graduate programs are treated differently.',
          whereToFind:
            'Your transcript or student record. Count terms you completed, not terms you registered for.',
          authorityConfirmation:
            'Cornell verifies your enrollment history against your official record and decides whether the requirement is met.',
        },
      },
      {
        id: 'cpt-type',
        label: 'Is this part-time or full-time training?',
        helper: 'Twenty hours per week or less is treated as part time.',
        type: 'radio',
        required: true,
        necessity: 'core',
        needsAuthorityConfirmation: false,
        options: [
          { value: 'part-time', label: 'Part time — 20 hrs/week or less' },
          { value: 'full-time', label: 'Full time — more than 20 hrs/week' },
        ],
        prefill: ({ internship }) => {
          const hours = Number(internship.hoursPerWeek);
          if (!internship.hoursPerWeek || Number.isNaN(hours)) return null;
          return hours > 20 ? 'full-time' : 'part-time';
        },
        prefillSource: 'your hours per week',
        guidance: {
          whatItMeans:
            'The category your training falls into, based purely on the hours in your offer letter.',
          whyNeeded:
            'The two categories are handled differently, particularly during the academic year when full-time work conflicts with full-course-of-study expectations.',
          whereToFind: 'The hours per week stated in your offer letter.',
          authorityConfirmation: null,
        },
      },
      {
        id: 'requested-dates',
        label: 'What exact dates are you requesting?',
        helper: 'These must match your offer letter exactly.',
        type: 'text',
        required: true,
        necessity: 'core',
        needsAuthorityConfirmation: false,
        prefill: ({ internship }) => {
          if (!internship.startDate || !internship.endDate) return null;
          return `${formatDateLong(internship.startDate)} — ${formatDateLong(internship.endDate)}`;
        },
        prefillSource: 'your internship dates',
        guidance: {
          whatItMeans: 'The first and last day you are asking to be authorized to work.',
          whyNeeded:
            'Authorization covers an exact range. Working a single day outside it is a serious problem, so the dates on your request, your offer letter, and your I-20 all have to agree.',
          whereToFind:
            'Your offer letter. If your employer wrote something vague, get a corrected letter before you request anything.',
          authorityConfirmation: null,
        },
      },
      {
        id: 'prior-cpt',
        label: 'Have you used CPT before?',
        helper: 'Useful context for your adviser conversation.',
        type: 'radio',
        required: false,
        necessity: 'supporting',
        needsAuthorityConfirmation: true,
        options: [
          { value: 'no', label: 'No, this would be my first' },
          { value: 'yes-part-time', label: 'Yes — part time' },
          { value: 'yes-full-time', label: 'Yes — full time' },
          { value: 'not-sure', label: 'Not sure' },
        ],
        guidance: {
          whatItMeans: 'Whether you have previously been authorized for CPT at any U.S. school.',
          whyNeeded:
            'Prior full-time CPT can interact with other training options later in your studies, so your record matters before a new request.',
          whereToFind:
            'Your previous I-20s, or your international student office’s record of your case.',
          authorityConfirmation:
            'Cornell can see your authorization history — ask them rather than guessing if you are unsure.',
        },
      },
    ],
  },
  {
    id: 'employment-details',
    title: 'Employment details',
    description: 'The specifics about where you will work and who is responsible for you.',
    questions: [
      {
        id: 'employer-legal-name',
        label: 'Employer name, exactly as written on your offer letter',
        type: 'text',
        required: true,
        necessity: 'core',
        needsAuthorityConfirmation: false,
        prefill: ({ internship }) => internship.employer.trim() || null,
        prefillSource: 'your internship information',
        guidance: {
          whatItMeans:
            'The legal entity making the offer — which is sometimes different from the brand name you know.',
          whyNeeded:
            'Authorization names one employer. A mismatch between your request and your letter causes delays.',
          whereToFind: 'The letterhead and signature block of your offer letter.',
          authorityConfirmation: null,
        },
      },
      {
        id: 'work-address',
        label: 'Full U.S. work address',
        helper: 'Street, city, state, and ZIP — the site where you will actually work.',
        type: 'textarea',
        required: true,
        necessity: 'core',
        needsAuthorityConfirmation: false,
        prefill: ({ internship }) => {
          const parts = [
            internship.addressStreet,
            [internship.addressCity, internship.addressState].filter(Boolean).join(', '),
            internship.addressZip,
          ].filter(Boolean);
          return parts.length ? parts.join('\n') : null;
        },
        prefillSource: 'your internship information',
        guidance: {
          whatItMeans:
            'The physical location where you will perform the work, including street number and ZIP code.',
          whyNeeded:
            'Training is authorized for a specific location. A P.O. box, a city name alone, or an office nickname is not sufficient.',
          whereToFind:
            'Your offer letter, or ask your recruiter directly. If you will work remotely, ask which address should be listed — that answer is not obvious.',
          authorityConfirmation:
            'If your internship is remote or hybrid, ask Cornell which address they expect before you submit.',
        },
      },
      {
        id: 'supervisor',
        label: 'Supervisor name and job title',
        helper: 'Commonly requested, though Bridge cannot confirm Cornell requires it.',
        type: 'text',
        required: false,
        necessity: 'supporting',
        needsAuthorityConfirmation: false,
        placeholder: 'Example: Priya Raman, Senior Manager, Data Insights',
        guidance: {
          whatItMeans: 'The person at the employer who will oversee your work day to day.',
          whyNeeded:
            'Requests routinely ask for a named supervisor so the training has an accountable point of contact.',
          whereToFind:
            'Your offer letter often names who you report to. If not, ask your recruiter.',
          authorityConfirmation: null,
        },
      },
      {
        id: 'academic-adviser',
        label: 'Who is your academic adviser for this request?',
        helper: 'The person who will review and confirm the academic connection.',
        type: 'text',
        required: true,
        necessity: 'core',
        needsAuthorityConfirmation: true,
        placeholder: 'Name and department',
        guidance: {
          whatItMeans:
            'The faculty member or program adviser whose confirmation your request depends on.',
          whyNeeded:
            'Nothing moves forward until this person signs off, so identifying them early is often the difference between one week and four.',
          whereToFind:
            'Your student portal usually lists your assigned adviser. Your department’s student services office can confirm who handles internship requests.',
          authorityConfirmation:
            'Confirm with your department that this is the right person before you send anything.',
        },
      },
    ],
  },
];

export const CPT_WORKSHEET_QUESTIONS = CPT_WORKSHEET_SECTIONS.flatMap(
  (section) => section.questions,
);

export const CPT_REQUIRED_QUESTION_IDS = CPT_WORKSHEET_QUESTIONS.filter((q) => q.required).map(
  (q) => q.id,
);

export const CPT_AUTHORITY_QUESTIONS = CPT_WORKSHEET_QUESTIONS.filter(
  (q) => q.needsAuthorityConfirmation,
);

/** Questions are numbered continuously across sections. */
export const CPT_SECTION_OFFSETS: number[] = CPT_WORKSHEET_SECTIONS.reduce<number[]>(
  (offsets, _section, index) =>
    offsets.concat(
      index === 0 ? 0 : offsets[index - 1] + CPT_WORKSHEET_SECTIONS[index - 1].questions.length,
    ),
  [],
);
