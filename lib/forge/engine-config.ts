export const forgeEngineConfig = {
  scoreWindows: [
    { maxAgeDays: 7, weight: 1 },
    { maxAgeDays: 30, weight: 0.6 },
    { maxAgeDays: 90, weight: 0.3 },
  ],
  scoreWindowDays: 90,
  inactivityGraceDays: 2,
  inactivityReminderDay: 3,
  inactivityPushOfferDay: 4,
  slowInactivityDecay: 0.01,
  normalInactivityDecay: 0.03,
  slowDecayEndDay: 7,
  forgePause: {
    maximumConsecutiveDays: 14,
    maximumTotalDaysPerYear: 30,
  },
  milestoneRequirements: [
    {
      title: 'Apprentice',
      minimumFinalizedScoredDays: 7,
      minimumRollingAverageScore: 70,
      rollingWindowFinalizedScoredDays: 7,
    },
    {
      title: 'Builder',
      minimumFinalizedScoredDays: 30,
      minimumRollingAverageScore: 80,
      rollingWindowFinalizedScoredDays: 30,
    },
    {
      title: 'Craftsman',
      minimumFinalizedScoredDays: 90,
      minimumRollingAverageScore: 88,
      rollingWindowFinalizedScoredDays: 90,
    },
    {
      title: 'Blacksmith',
      minimumFinalizedScoredDays: 365,
      minimumRollingAverageScore: 92,
      rollingWindowFinalizedScoredDays: 365,
    },
    {
      title: 'Master Smith',
      minimumFinalizedScoredDays: 730,
      minimumRollingAverageScore: 93,
      rollingWindowFinalizedScoredDays: 730,
    },
    {
      title: 'Grandmaster',
      minimumFinalizedScoredDays: 1095,
      minimumRollingAverageScore: 94,
      rollingWindowFinalizedScoredDays: 1095,
    },
    {
      title: 'Legend',
      minimumFinalizedScoredDays: 1825,
      minimumRollingAverageScore: 95,
      rollingWindowFinalizedScoredDays: 1825,
    },
  ],
  milestoneIdentityStages: [
    {
      name: 'Building Your Forge',
      shortDescription: "You're laying the foundation.",
      meaning:
        'This is the foundation stage. Every finalized day becomes proof that your identity is being built through action.',
      requirement: 'Complete 7 finalized scored days with a 70+ rolling average.',
      inspirationalQuote: 'The forge is lit by the first promises you keep.',
    },
    {
      name: 'Apprentice',
      shortDescription: 'You have begun shaping your commitments into identity.',
      meaning:
        'You are learning the rhythm of showing up and turning intention into visible evidence.',
      requirement: 'Complete 7 finalized scored days with a 70+ rolling average.',
      inspirationalQuote: 'Small proof repeated becomes a new standard.',
    },
    {
      name: 'Builder',
      shortDescription: 'You are showing up and creating proof through action.',
      meaning:
        'Your consistency is becoming sturdy enough to support bigger promises and longer arcs.',
      requirement: 'Complete 30 finalized scored days with an 80+ rolling average.',
      inspirationalQuote: 'Build the day well, and the life begins to follow.',
    },
    {
      name: 'Craftsman',
      shortDescription: 'Your consistency is becoming visible in your daily life.',
      meaning:
        'You are refining your practice with care, precision, and repeatable follow-through.',
      requirement: 'Complete 90 finalized scored days with an 88+ rolling average.',
      inspirationalQuote: 'Craft is what remains after motivation leaves.',
    },
    {
      name: 'Blacksmith',
      shortDescription: 'Pressure is becoming part of how you are forged.',
      meaning:
        'You have carried discipline through enough time for pressure to become material, not obstacle.',
      requirement: 'Complete 365 finalized scored days with a 92+ rolling average.',
      inspirationalQuote: 'Heat, pressure, and patience make the metal honest.',
    },
    {
      name: 'Master Smith',
      shortDescription: 'You have built durable evidence of who you are becoming.',
      meaning:
        'Your identity is no longer a wish. It is a demonstrated pattern with depth and durability.',
      requirement: 'Complete 730 finalized scored days with a 93+ rolling average.',
      inspirationalQuote: 'Mastery is proof kept long after novelty fades.',
    },
    {
      name: 'Grandmaster',
      shortDescription: 'Your commitments now reflect uncommon discipline.',
      meaning:
        'You are sustaining a rare level of identity alignment across seasons, setbacks, and change.',
      requirement: 'Complete 1,095 finalized scored days with a 94+ rolling average.',
      inspirationalQuote: 'The uncommon life is built by common days kept sacred.',
    },
    {
      name: 'Legend',
      shortDescription: 'Your identity has become a standard you live by.',
      meaning:
        'You have forged a legacy of consistency: a standard proven over years, not moments.',
      requirement: 'Complete 1,825 finalized scored days with a 95+ rolling average.',
      inspirationalQuote: 'A legend is a promise kept for so long it becomes a way.',
    },
  ],
  milestoneCelebrationEffects: {
    fullScreenCelebration: false,
    sound: false,
    vibration: false,
    confetti: false,
    forgeGlow: false,
  },
  visualProgressPrivacyRules: {
    privateByDefault: true,
    staysLocalInFreeVersion: true,
    localMetadataOnlyInAsyncStorage: true,
    futurePhotoFilesUseAppPrivateStorage: true,
    neverSharedWithAccountabilityPartners: true,
    neverUploadedAutomatically: true,
    neverUsedForAdvertising: true,
    neverAnalyzedByAi: true,
    futureCloudBackupRequiresExplicitConsent: true,
    usersCanPermanentlyDeletePhotos: true,
    uiPromiseLines: [
      'Your photos belong to you.',
      'Forge never shares them.',
      'Stored privately on this device.',
    ],
  },
  visualProgressComparisonWindows: ['30 Days', '60 Days', '90 Days', '180 Days', '1 Year', 'Custom'],
  visualProgressGalleryFilters: ['All', 'Front', 'Side', 'Back', 'Custom'],
  visualProgressIntegrationPoints: {
    camera:
      'Capture a photo, receive a temporary local URI, then create VisualProgressPhoto metadata with the current Forge summary.',
    photoLibrary:
      'Import only after explicit user action and permission, then copy into app-private storage before saving metadata.',
    privateFileStorage:
      'Store future photo files in app-private local storage; AsyncStorage stores metadata only.',
    imageCompression:
      'Compress a captured/imported image before final private-file persistence, preserving the original capture metadata.',
    ghostOverlay:
      'Use comparison lookup results to align a selected older photo beneath the live camera preview or future image viewer.',
    retakeFlow:
      'Discard unsaved temporary captures before metadata creation; saved photos remain untouched unless explicitly deleted.',
    permanentDeletion:
      'Soft delete metadata first, then remove the private local file and purge metadata when permanent deletion is confirmed.',
  },
  visualProgressGhostOverlay: {
    defaultOpacity: 0.35,
    minimumOpacity: 0.1,
    maximumOpacity: 0.7,
    opacityStep: 0.1,
    guideColor: 'rgba(255, 255, 255, 0.58)',
    guideAccentColor: 'rgba(255, 122, 26, 0.58)',
  },
  smartHome: {
    focusLimit: 3,
    timeWindows: {
      morning: { startHour: 4, endHour: 11 },
      afternoon: { startHour: 12, endHour: 16 },
      evening: { startHour: 17, endHour: 3 },
    },
  },
} as const;
