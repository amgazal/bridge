import type { CheckStatus, OfferCheckId } from '../src/types';

/**
 * Made-up offer letters for measuring the built-in checker. Each phrase carries
 * the answer a careful reader would give. The "practice" phrases may be used to
 * improve the rules. The "final" phrases may only be used to measure them. The
 * "awkward" ones were written after the rules were finished, to try to break them.
 */
type Phrase = [text: string, answer: CheckStatus];
type Group = 'practice' | 'final' | 'awkward';

const HEADINGS: Record<Group, Phrase[]> = {
  practice: [
    ['Larkfield Robotics, Inc.\n88 Foundry Road\nwww.larkfieldrobotics.example', 'present'],
    ['TIDEWATER HEALTH SYSTEMS LLC\nPeople Operations\n(555) 010-0142', 'present'],
    ['Hey! So excited to share this with you.', 'missing'],
    ['Subject: your internship!\n\nQuick note to make it official.', 'missing'],
    ['Oakline Bank\nEarly Careers\ncareers@oakline.example', 'present'],
  ],
  final: [
    ['Bramble & Finch Architects\n(555) 010-0199\nhello@bramblefinch.example', 'present'],
    ['PINECREST ENERGY CORPORATION\nOffice of Campus Recruiting', 'present'],
    ['Hi there, great talking with you today!', 'missing'],
    ['Mosaic Learning\nwww.mosaiclearning.example\nTalent Team', 'present'],
    ['Good news, you got it. Details are below.', 'missing'],
  ],
  awkward: [
    ['3Dux Studio\nhttps://3dux.example', 'present'],
    ['university of the lakes\ncenter for materials research\n(555) 010-0177', 'present'],
    ['From: Priya\nSent: Tuesday\nRe: next steps', 'missing'],
    ['STRICTLY CONFIDENTIAL\n\nGreywater Partners LP', 'present'],
    ['Welcome Aboard', 'missing'],
  ],
};

/** Start and end are written together, because letters usually do. */
const DATES: Record<Group, [text: string, start: CheckStatus, end: CheckStatus][]> = {
  practice: [
    ['Your first day will be Monday, June 7, 2027 and your last day will be Friday, August 13, 2027.', 'present', 'present'],
    ['The internship runs from June 7, 2027 through August 13, 2027.', 'present', 'present'],
    ['You will join us on June 7, 2027 for a twelve-week program.', 'present', 'unclear'],
    ['Your anticipated start date is in early June 2027, with an end date to be determined.', 'unclear', 'unclear'],
    ['Start: 06/07/2027\nEnd: 08/13/2027', 'present', 'present'],
    ['We will be in touch about scheduling once your paperwork is done.', 'missing', 'missing'],
    ['Your start date is June 7, 2027. This position is expected to last about 10 weeks.', 'present', 'unclear'],
    ['Employment begins June 7, 2027. This offer will remain open until April 2, 2027.', 'present', 'missing'],
  ],
  final: [
    ['We would like you to report for work on 14 June 2027 and to finish on 20 August 2027.', 'present', 'present'],
    ['Term of internship: June 14, 2027 – August 20, 2027.', 'present', 'present'],
    ['Your tenure with us will commence on June 14, 2027 and conclude on August 20, 2027.', 'present', 'present'],
    ['The program starts in mid-June and wraps up in late August.', 'unclear', 'unclear'],
    ['Your start date is June 14, 2027. Please sign and return this letter by April 9, 2027.', 'present', 'missing'],
    ['This is a summer 2027 position. Exact dates will follow from your manager.', 'unclear', 'unclear'],
    ['You will start on June 14, 2027. Your health coverage is effective through December 31, 2027.', 'present', 'missing'],
    ['Interns arrive June 14, 2027 and depart August 20, 2027.', 'present', 'present'],
  ],
  awkward: [
    ['Your engagement is for the period 7 June 2027 up to and including 13 August 2027.', 'present', 'present'],
    ['Please arrive at 9 a.m. on Monday the 7th of June. We expect to finish on the 13th of August.', 'unclear', 'unclear'],
    ['Orientation begins on June 3, 2027 and is optional. Paid work starts the following Monday.', 'unclear', 'missing'],
    ['Onboarding is on 7.6.2027. The last working day is 13.8.2027.', 'present', 'present'],
    ['Your start date is June 7, 2027, subject to change. The project it supports ends December 2028.', 'present', 'missing'],
    ['The assignment lasts from June 7 through August 13 of 2027.', 'present', 'present'],
    ['The previous intern finished on August 14, 2026. We would like you to begin June 7, 2027.', 'present', 'missing'],
    ['Employment is at will and has no fixed end. It begins on June 7, 2027.', 'present', 'missing'],
  ],
};

const HOURS: Record<Group, Phrase[]> = {
  practice: [
    ['You will be scheduled for 40 hours per week.', 'present'],
    ['Your weekly schedule will be 37.5 hours.', 'present'],
    ['This is a full-time position.', 'unclear'],
    ['You will be paid $31.00 per hour, every two weeks.', 'missing'],
    ['You will work eight hours a day, five days a week.', 'present'],
    ['You are expected to work forty (40) hours each week.', 'present'],
  ],
  final: [
    ['Standard working hours are 40 per week.', 'present'],
    ['The role is part-time while classes are in session.', 'unclear'],
    ['Your hourly rate will be $29.50, less applicable withholdings.', 'missing'],
    ['You will work 20 hours/week.', 'present'],
    ['Interns work Monday to Friday, 9:00 a.m. to 5:00 p.m., for a total of 35 hours weekly.', 'present'],
    ['After 40 hours of training you will receive your badge.', 'missing'],
  ],
  awkward: [
    ['You will work no more than 20 hours in any week.', 'present'],
    ['Core hours are 10 to 4. The rest is flexible.', 'unclear'],
    ['Overtime applies after 40 hours per week.', 'missing'],
    ['Your time commitment is 0.5 FTE.', 'unclear'],
    ['Schedule: M-F, 8h/day (40h/wk).', 'present'],
    ['Expect a normal forty-hour week.', 'present'],
  ],
};

const DUTIES: Record<Group, Phrase[]> = {
  practice: [
    ['Your responsibilities will include designing test fixtures for our drive units, running endurance tests in the lab, recording the results, and writing a short report on each one. You will also help the controls team tune motor settings and will present your findings to the engineering group at the end of the summer, with support from your mentor.', 'present'],
    ['You will be joining us as a Product Intern.', 'missing'],
    ['In this role you will help with projects as needed.', 'unclear'],
    ['During the summer you will analyze claims data in SQL and Python, build a dashboard that tracks how long approvals take, interview the staff who use it, and recommend changes. Your work will be reviewed each week by a senior analyst, and your final project will be presented to the operations leadership team in August.', 'present'],
  ],
  final: [
    ['Your day-to-day work will involve drafting floor plans in CAD, building physical models, checking drawings against the building code, and joining site visits. You will prepare materials for two client presentations and keep the project archive up to date, working closely with a licensed architect who will review your drawings every week.', 'present'],
    ['Your title will be Engineering Intern, reporting to Dana Whitlock.', 'missing'],
    ['You will support the team with various tasks.', 'unclear'],
    ['As part of the grid planning group, you will collect load data from substations, clean it, and build forecasts that planners use to schedule maintenance. You will document your methods, compare your forecasts with the ones used today, and explain the differences to the group. You will also shadow field engineers for two days in July.', 'present'],
  ],
  awkward: [
    ['We build, test, deploy and support payment software for four thousand shops, and our interns tell us they love the culture, the mentors and the weekly lunch where teams present what they design. You will be a Software Intern.', 'missing'],
    ['What you will do:\n- Label sensor recordings\n- Train and evaluate small classifiers in Python\n- Compare results with the current system\n- Write up what you find for the field team', 'present'],
    ['The intern shall catalogue the Ruiz papers, transcribe letters from Spanish, photograph fragile items, and write short descriptions that go into the public catalogue. An archivist will read each description, and the intern will talk about the collection at an open day in July.', 'present'],
    ['Responsibilities: to be discussed with your manager when you arrive.', 'unclear'],
  ],
};

const ADDRESS: Record<Group, Phrase[]> = {
  practice: [
    ['You will work at 410 Mercer Street, Suite 900, Seattle, WA 98109.', 'present'],
    ['You will be based in our Denver office.', 'missing'],
    ['Your work location is 77 Harbor Way, Oakland, California 94607.', 'present'],
    ['This position is located in Austin, TX.', 'unclear'],
    ['Work site: 1200 N 5th St, Philadelphia, PA 19122', 'present'],
  ],
  final: [
    ['Please report to 2150 Lakeshore Blvd, Chicago, IL 60614.', 'present'],
    ['You will work from our headquarters in Minneapolis.', 'missing'],
    ['Location: 9 Research Park Drive, Ithaca, New York 14850', 'present'],
    ['You will work at One Liberty Plaza, New York, NY 10006.', 'present'],
    ['The role is based in Raleigh, NC 27601.', 'unclear'],
  ],
  awkward: [
    ['You will work at 1500 Broadway, 21st Floor, New York, NY 10036.', 'present'],
    ['This is a remote role. Our mailing address is 12 Elm Street, Dover, DE 19901.', 'missing'],
    ['You will be at the Hartwell Building, Room 214, on our Ann Arbor campus.', 'missing'],
    ['Site: 40 Rue de Rivoli, 75004 Paris, France', 'missing'],
    ['Report to 600 W. 9th Ave. Ste. 12\nAnchorage AK 99501', 'present'],
  ],
};

const SIGNATURES: Record<Group, Phrase[]> = {
  practice: [
    ['Sincerely,\n\nElena Marsh\nDirector, Early Careers\nDate: March 22, 2027', 'present'],
    ['Thanks,\nElena', 'missing'],
    ['Best regards,\n\nElena Marsh\nHuman Resources Manager\nMarch 22, 2027', 'present'],
    ['Sincerely,\nElena Marsh', 'unclear'],
  ],
  final: [
    ['Yours sincerely,\n\nTomas Reyes\nVice President, Talent\nSigned March 29, 2027', 'present'],
    ['Cheers, Tomas', 'missing'],
    ['Respectfully,\n\nTomas Reyes\nChief People Officer\n3/29/2027', 'present'],
    ['Kind regards,\nTomas Reyes', 'unclear'],
  ],
  awkward: [
    ['/s/ Ngozi Obi\nGeneral Counsel\n04/02/2027', 'present'],
    ['Warmly,\n\nNgozi Obi\nHead of Studio\nApril 2, 2027', 'present'],
    ['Sincerely,\n\n______________________\nDirector of Talent\nDate: April 2, 2027', 'unclear'],
    ['Sincerely,\nThe Talent Team\nApril 2, 2027', 'unclear'],
  ],
};

/** Ordinary sentences that mention dates, offices and hours without answering anything. */
const EXTRAS: Record<Group, string[]> = {
  practice: [
    'This offer depends on a standard background check.',
    'Please reply by April 2, 2027 to accept.',
    'You will earn one hour of sick time for every 30 hours worked.',
    'Our company was founded on May 1, 1998 and now has three offices.',
  ],
  final: [
    'You will need to complete Form I-9 within three days of starting.',
    'Kindly return a countersigned copy no later than April 9, 2027.',
    'You will be paid on the 15th and last day of each month.',
    'Parking is free, and lunch is provided on Fridays.',
  ],
  awkward: [
    'If you worked here before June 1, 2025, tell us your old employee number.',
    'Our Boston team, at 5 Pier Road, Boston, MA 02110, sends its congratulations.',
    'The stipend is paid in two parts, on July 1, 2027 and at the end of the program.',
    'Questions? The office is open 40 hours a week.',
  ],
};

export interface Letter {
  text: string;
  answers: Record<OfferCheckId, CheckStatus>;
}

/** The same letters every time. Each phrase meets different neighbours, because rules can trip over those. */
export function letters(group: Group, count = 80): Letter[] {
  let seed = { practice: 11, final: 29, awkward: 47 }[group];
  const pick = <T,>(list: T[]): T => {
    seed = (seed * 48271) % 2147483647;
    return list[seed % list.length];
  };
  return Array.from({ length: count }, () => {
    const [heading, document] = pick(HEADINGS[group]);
    const [dates, start, end] = pick(DATES[group]);
    const [hours, perWeek] = pick(HOURS[group]);
    const [duties, work] = pick(DUTIES[group]);
    const [address, place] = pick(ADDRESS[group]);
    const [signature, signed] = pick(SIGNATURES[group]);
    const text = [
      heading,
      'Dear Maya,',
      `We are pleased to offer you an internship. ${dates}`,
      `${hours} ${address}`,
      duties,
      `${pick(EXTRAS[group])} ${pick(EXTRAS[group])}`,
      signature,
    ].join('\n\n');
    return {
      text,
      answers: {
        'employer-document': document,
        'start-date': start,
        'end-date': end,
        'hours-per-week': perWeek,
        duties: work,
        'employer-address': place,
        signature: signed,
      },
    };
  });
}
