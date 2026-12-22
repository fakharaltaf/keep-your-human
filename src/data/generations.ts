import type { ChapterDef } from './chapters';

/** Problems that enter the mix in later generations. Same format as story chapters. */
export const NEW_PROBLEMS: ChapterDef[] = [
  {
    id: 101, title: 'The picky eater', icon: 'broccoli', part: 2, who: 'main', kind: 'picky', hint: 'Let him help make the food.',
    intro: ['This one will not eat anything green.', 'Or anything round. Or anything on Tuesdays.'],
    symptom: 'refuseKibble',
    clues: ['It pushes the plate away. The plate is balanced. You checked.', 'It watches the stove with great interest.', 'Humans trust food they made themselves. You read that somewhere. On a human.'],
    tray: ['cookie', 'plate', 'pizza', 'morekibble'],
    wrong: {
      cookie: { line: 'A cookie. He ate it. He is still picky. Now he is picky and bouncing.', gag: [{ m: 'chew' }, { special: 'sugarRush' }] },
      pizza: { line: 'Pizza. He picked off everything. He ate the cardboard.', gag: [{ m: 'hold' }, { act: 'eatSpit' }] },
      morekibble: { line: 'Kibble. You know better. He knows you know better.', gag: [{ special: 'tower' }, { act: 'facepalm' }] },
    },
    need: ['plate'],
    right: { plate: 'A plate he arranges himself. He ate the broccoli. Mostly.' },
    fact: 'Picky eaters eat more when they help to make the food.',
    side: ['He made a face out of vegetables. Then ate the face.'], next: 'week',
  },
  {
    id: 102, title: 'The musician', icon: 'guitar', part: 2, who: 'main', kind: 'musician', hint: 'He can keep playing. Make it quieter for everyone else.',
    intro: ['This one plays the guitar.', 'At three in the morning. The tank next door has complained by tapping.'],
    symptom: 'ballTalk',
    clues: ['It plays music. The music is loud. The night is quiet. Mostly.', 'The neighbours are lying awake with their arms crossed.', 'It does not need to stop. It needs to be quieter.'],
    tray: ['speaker', 'drum', 'headphones', 'earplugs'],
    wrong: {
      speaker: { line: 'A speaker. Now the whole shelf can hear him.', gag: [{ m: 'shake' }, { fx: 'notes' }, { act: 'coverEars', who: 'other' }] },
      drum: { line: 'A drum. You have formed a band. Nobody asked for a band.', gag: [{ m: 'shake' }, { sfx: 'thud' }, { act: 'dance' }] },
      earplugs: { line: 'Alien ear plugs. You cannot hear him. The neighbours can.', gag: [{ special: 'earplugs' }] },
    },
    need: ['headphones'],
    right: { headphones: 'Headphones. He plays. Nobody hears. Everybody sleeps.' },
    fact: 'Some humans need to make noise. Headphones let everyone else sleep.',
    side: ['He still plays at three in the morning. Silently. He nods along.'], next: 'week',
  },
  {
    id: 103, title: 'The tidy one', icon: 'broom', part: 2, who: 'main', kind: 'tidy', hint: 'Everything needs a place with a lid.',
    intro: ['This one tidies.', 'Constantly. Even you. He tried to dust your finger.'],
    symptom: 'cornerSearch',
    clues: ['It walks from mess to mess. It never sits.', 'It lines things up. Then lines them up again.', 'Everything needs a place. A place with a lid.'],
    tray: ['plant', 'box', 'pizza', 'drum'],
    wrong: {
      plant: { line: 'A plant. He dusted every leaf. Twice.', gag: [{ m: 'stay' }, { act: 'pointAt' }, { act: 'proud' }] },
      pizza: { line: 'Pizza. Crumbs. He is not well.', gag: [{ m: 'hold' }, { act: 'scream' }, { m: 'throwOut' }] },
      drum: { line: 'A drum. Noise is a kind of mess.', gag: [{ m: 'shake' }, { act: 'coverEars' }] },
    },
    need: ['box'],
    right: { box: 'A box with a lid. Everything has a place. He sat down for the first time today.' },
    fact: 'Very tidy humans relax when everything has a place.',
    side: ['He labelled the box. The label says BOX.'], next: 'week',
  },
  {
    id: 104, title: 'The night-shift worker', icon: 'moon', part: 2, who: 'main', kind: 'nightshift', hint: 'His night is your day. Change when the sun comes on.',
    intro: ['This one works at night.', 'Every morning the sun comes on and wakes him up.'],
    symptom: 'blanketHead',
    clues: ['It sleeps in the day. That is backwards. Or you are.', 'The sun is on. It is pulling the blanket up.', 'Its night is your day. The sun does not know that.'],
    tray: ['strongsun', 'suntimer', 'loudclock', 'pizza'],
    wrong: {
      strongsun: { line: 'A stronger sun. He built a blanket fort with a little door.', gag: [{ m: 'flash' }, { act: 'hide' }] },
      loudclock: { line: 'A louder clock. He is up. He is not happy.', gag: [{ m: 'shake' }, { act: 'angry' }] },
      pizza: { line: 'Breakfast pizza at his bedtime. He ate it asleep.', gag: [{ m: 'chew' }, { act: 'sleepy' }] },
    },
    need: ['suntimer'],
    right: { suntimer: 'The sun timer. Tap the sun. Let him have his day at night.' },
    fact: 'Night workers need darkness in the day. Their sleep is just as important.',
    side: ['He sleeps until noon. Then he goes to work at midnight. He is thriving.'], next: 'week',
  },
  {
    id: 105, title: 'The one who studies you', icon: 'telescopeemoji', part: 2, who: 'main', kind: 'studies', hint: 'Help him study you properly.',
    intro: ['This one watches you.', 'Closely. With a notebook.'],
    symptom: 'tug',
    clues: ['It squints at you through its fingers. It is taking notes.', 'Every time you move, it writes something down.', 'It wants to see you properly. You are very far away. For a human.'],
    tray: ['sunglasses', 'sign', 'telescope', 'book'],
    wrong: {
      sunglasses: { line: 'You gave him sunglasses. He wrote: "The giant wants me to look cooler."', gag: [{ m: 'stay' }, { extra: 'glasses', secs: 2 }, { act: 'proud' }] },
      sign: { line: 'A DO NOT LOOK sign. He looked closer. He wrote it down.', gag: [{ m: 'stay' }, { act: 'pointAt' }, { act: 'laugh' }] },
      book: { line: 'A book. He already has a book. It is about you.', gag: [{ m: 'hold' }, { act: 'read' }] },
    },
    need: ['telescope'],
    right: { telescope: 'A telescope, pointed at you. He is very happy. You feel very seen.' },
    fact: 'Curious humans need something to study. Apparently that is you.',
    side: ['He has started a book. It is called "Alien Care Manual".'], next: 'week',
  },
  {
    id: 106, title: 'Twins', icon: 'tshirt', part: 2, who: 'pair', kind: 'twins', hint: 'Make one of them look different.',
    intro: ['There are two of them. They are identical.', 'You keep giving things to the wrong one.'],
    symptom: 'armsCrossed',
    clues: ['Two humans. Same face. Same shirt. Same crossed arms.', 'One got the pizza. The other one says it was supposed to be theirs.', 'If only one of them looked different. Just a little.'],
    tray: ['mirror', 'tshirt', 'sign', 'photo'],
    wrong: {
      mirror: { line: 'A mirror. Now there are four of them.', gag: [{ m: 'stay' }, { act: 'confused', who: 'all' }] },
      sign: { line: 'Name signs. You mixed them up immediately.', gag: [{ m: 'stay' }, { act: 'facepalm', who: 'all' }] },
      photo: { line: 'A photo of them. You cannot tell which is which in that either.', gag: [{ m: 'flash' }, { act: 'shrug', who: 'all' }] },
    },
    need: ['tshirt'],
    right: { tshirt: 'A different shirt for one of them. Now you can tell. So can they.' },
    fact: 'Twins are two different people. Treat them that way.',
    side: ['One is the blue one. One is the other one. They both like that.'], next: 'week',
  },
];
export const NEW_ORDER = [101, 102, 103, 104, 105, 106];

/** Part 1 problems that replay (faster) in each generation. */
export const GEN_KINDS = ['feed', 'food', 'privacy', 'sleep', 'sun', 'leak', 'cold', 'toilet', 'fitness'];
