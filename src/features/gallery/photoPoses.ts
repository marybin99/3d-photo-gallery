const raisedFist = {
  leftArm: [0, -.23],
  rightArm: [-.09, 2.77],
  rightShoulder: [.275, .671, .024],
  legSpread: .44,
  hand: 'fist',
} as const;

export const photoPoses = {
  'fist-front': { ...raisedFist, label: '주먹 들기 · 앞', fromBack: false },
  'fist-back': { ...raisedFist, label: '주먹 들기 · 뒤', fromBack: true },
  'thumbs-up': {
    label: '따봉',
    leftArm: [0, -.34],
    rightArm: [1.44, .53],
    rightShoulder: [.206, .657, .024],
    legSpread: .05,
    hand: 'thumb',
    fromBack: false,
  },
  peace: {
    label: '브이',
    leftArm: [0, -.29],
    rightArm: [-.72, 2.18],
    rightShoulder: [.27, .657, -.045],
    legSpread: .1,
    hand: 'peace',
    fromBack: false,
  },
  'cheek-heart': {
    label: '볼하트',
    leftArm: [0, -.3],
    rightArm: [-1.02, 2.56],
    rightShoulder: [.27, .68, -.155],
    legSpread: .05,
    hand: 'heart',
    fromBack: false,
  },
  pockets: {
    label: '바지 주머니',
    legSpread: .12,
    hand: 'pockets',
    fromBack: false,
  },
} as const;

export type PhotoPose = keyof typeof photoPoses;
