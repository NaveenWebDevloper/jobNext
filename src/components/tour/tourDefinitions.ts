export interface TourLocalizedText {
  en: { title: string; body: string };
  te: { title: string; body: string };
}

export interface TourStepDef extends TourLocalizedText {
  id: string;
  target: string; // matches [data-tour="<target>"]
  placement?: 'top' | 'bottom' | 'left' | 'right';
}

export interface ProductTourDef {
  id: 'tour_public_welcome' | 'tour_seeker_start' | 'tour_employer_start';
  titleEn: string;
  titleTe: string;
  steps: TourStepDef[];
}

export interface CoachMarkDef extends TourLocalizedText {
  id:
    | 'cm_profile_ats'
    | 'cm_profile_privacy'
    | 'cm_perf_gauge'
    | 'cm_pipeline_funnel'
    | 'cm_postjob_ai';
  target: string;
  placement?: 'top' | 'bottom' | 'left' | 'right';
}

export const PRODUCT_TOURS: Record<ProductTourDef['id'], ProductTourDef> = {
  tour_public_welcome: {
    id: 'tour_public_welcome',
    titleEn: 'Explore JobzNext (Quick Tour)',
    titleTe: 'JobzNext పరిచయం (త్వరిత టూర్)',
    steps: [
      {
        id: 'pub-search',
        target: 'hero-search',
        placement: 'bottom',
        en: {
          title: 'Search Jobs by Skill, District & Voice',
          body: 'Type a job title, trade skill, or district — or tap the mic button to speak in Telugu or English.',
        },
        te: {
          title: 'నైపుణ్యం, జిల్లా & వాయిస్‌తో ఉద్యోగాలు వెతకండి',
          body: 'ఉద్యోగం పేరు లేదా జిల్లా టైప్ చేయండి — లేదా మైక్ బటన్ నొక్కి తెలుగు/ఇంగ్లీష్‌లో మాట్లాడండి.',
        },
      },
      {
        id: 'pub-chips',
        target: 'hero-chips',
        placement: 'bottom',
        en: {
          title: 'One-Tap Quick Filters',
          body: 'Jump straight into Fresher jobs, IT & Software, Women Returners, Work From Home, or GPS-based Near Me roles.',
        },
        te: {
          title: 'త్వరిత ఫిల్టర్ చిప్స్',
          body: 'ఫ్రెషర్, ఐటీ & సాఫ్ట్‌వేర్, వర్క్ ఫ్రమ్ హోమ్ లేదా మీ సమీప ఉద్యోగాలను ఒక్క క్లిక్‌తో చూడండి.',
        },
      },
      {
        id: 'pub-lang',
        target: 'header-lang',
        placement: 'bottom',
        en: {
          title: 'Switch Between తెలుగు & English Anytime',
          body: 'Toggle the entire JobzNext portal, job titles, and resume views between English and Telugu.',
        },
        te: {
          title: 'ఎప్పుడైనా తెలుగు / ఇంగ్లీష్ మార్చుకోండి',
          body: 'వెబ్‌సైట్ మొత్తాన్ని తెలుగు లేదా ఇంగ్లీష్ భాషలోకి సులభంగా మార్చుకోవచ్చు.',
        },
      },
      {
        id: 'pub-qa',
        target: 'quick-actions',
        placement: 'top',
        en: {
          title: 'Fast Shortcuts for Every Need',
          body: 'Find walk-in drives today, government job notifications, skill quizzes, or build your free ATS resume.',
        },
        te: {
          title: 'అన్ని సేవలకు త్వరిత షార్ట్‌కట్స్',
          body: 'వాక్-ఇన్ డ్రైవ్‌లు, ప్రభుత్వ ఉద్యోగాలు, స్కిల్ టెస్టులు లేదా ఉచిత రెజ్యూమ్ బిల్డర్‌కు నేరుగా వెళ్ళండి.',
        },
      },
      {
        id: 'pub-guide',
        target: 'guide-widget',
        placement: 'left',
        en: {
          title: 'AI JobzNext Guide & Scam Checker',
          body: 'Need career help? Chat with JobzNext Guide anytime — and remember, verified employers never charge candidates any fee.',
        },
        te: {
          title: 'AI JobzNext గైడ్ & భద్రత',
          body: 'కెరీర్ సందేహాలు అడగండి. JobzNext లో ధృవీకరించబడిన సంస్థలు ఎలాంటి ఫీజులు అడగవు.',
        },
      },
    ],
  },

  tour_seeker_start: {
    id: 'tour_seeker_start',
    titleEn: 'Job Seeker Getting Started Tour',
    titleTe: 'ఉద్యోగార్థుల ప్రారంభ గైడ్',
    steps: [
      {
        id: 'sk-strength',
        target: 'seeker-completeness',
        placement: 'bottom',
        en: {
          title: 'Your Profile Strength & Completeness',
          body: 'Completing your skills, education, and resume raises your completeness toward 100% so recruiters discover you first.',
        },
        te: {
          title: 'మీ ప్రొఫైల్ బలం & పూర్తి శాతం',
          body: 'నైపుణ్యాలు, విద్య మరియు రెజ్యూమ్ పూర్తి చేస్తే రిక్రూటర్ల శోధనలో మీ ప్రొఫైల్ ముందుగా కనిపిస్తుంది.',
        },
      },
      {
        id: 'sk-profile',
        target: 'nav-profile',
        placement: 'right',
        en: {
          title: 'Profile, AI Resume Builder & Privacy',
          body: 'Upload your PDF/DOCX or craft an ATS-ready bilingual resume, manage documents, and control phone/email sharing.',
        },
        te: {
          title: 'ప్రొఫైల్, AI రెజ్యూమ్ బిల్డర్ & గోప్యత',
          body: 'మీ రెజ్యూమ్‌ను అప్‌లోడ్ చేయండి లేదా AI సహాయంతో తయారు చేసి కాంటాక్ట్ షేరింగ్ సెట్టింగ్స్ మార్చుకోండి.',
        },
      },
      {
        id: 'sk-perf',
        target: 'nav-performance',
        placement: 'right',
        en: {
          title: 'Profile Performance & Activity Gauge',
          body: 'See how many recruiters viewed or found you in search, check your 5-pillar Activity Level, and refresh your profile weekly.',
        },
        te: {
          title: 'ప్రొఫైల్ పనితీరు & యాక్టివిటీ స్కోర్',
          body: 'రిక్రూటర్లు మిమ్మల్ని ఎన్నిసార్లు చూశారో తెలుసుకోండి మరియు వారానికోసారి ప్రొఫైల్ రిఫ్రెష్ చేయండి.',
        },
      },
      {
        id: 'sk-recs',
        target: 'seeker-recs',
        placement: 'top',
        en: {
          title: 'AI-Matched Local Jobs',
          body: 'Review personalized openings near your district with clear skill-match scores and apply in 2 taps.',
        },
        te: {
          title: 'మీకు సరిపోయే AI ఉద్యోగాలు',
          body: 'మీ జిల్లా & నైపుణ్యాలకు సరిపోయే ఉద్యోగాలను చూసి రెండు క్లిక్‌లలో దరఖాస్తు చేయండి.',
        },
      },
      {
        id: 'sk-notif',
        target: 'notif-bell',
        placement: 'bottom',
        en: {
          title: 'Real-Time Alerts & Sound Cues',
          body: 'Get instant in-app, browser, and email alerts when employers shortlist you, schedule interviews, or send messages.',
        },
        te: {
          title: 'తక్షణ అలర్ట్స్ & నోటిఫికేషన్లు',
          body: 'షార్ట్‌లిస్ట్ లేదా ఇంటర్వ్యూ షెడ్యూల్ అయిన వెంటనే సౌండ్ మరియు ఇమెయిల్ అలర్ట్స్ పొందండి.',
        },
      },
    ],
  },

  tour_employer_start: {
    id: 'tour_employer_start',
    titleEn: 'Employer Hiring Tour',
    titleTe: 'రిక్రూటర్ ప్రారంభ గైడ్',
    steps: [
      {
        id: 'emp-post',
        target: 'emp-post-job',
        placement: 'bottom',
        en: {
          title: 'Post Jobs Free with AI JD Helper',
          body: 'Publish roles across 59 AP & Telangana districts in 3 guided steps with structured AI job descriptions.',
        },
        te: {
          title: 'AI సహాయంతో ఉచితంగా ఉద్యోగం పోస్ట్ చేయండి',
          body: '3 సులభ దశలలో AI ఉద్యోగ వివరణతో ఉచితంగా జాబ్ పోస్ట్ చేయండి.',
        },
      },
      {
        id: 'emp-pipe',
        target: 'nav-pipeline',
        placement: 'right',
        en: {
          title: 'Per-Job Candidate Hiring Pipeline',
          body: 'Track Views, Bookmarks, and Conversion % for each job, inspect full resumes side-by-side, and shortlist in 1 click.',
        },
        te: {
          title: 'ప్రతి ఉద్యోగానికి క్యాండిడేట్ పైప్‌లైన్',
          body: 'ప్రతి జాబ్ వీక్షణలు, సేవ్‌లు, కన్వర్షన్ % చూసి ఒక్క క్లిక్‌లో అభ్యర్థులను షార్ట్‌లిస్ట్ చేయండి.',
        },
      },
      {
        id: 'emp-resdex',
        target: 'nav-resdex',
        placement: 'right',
        en: {
          title: 'Resdex Candidate Database Search',
          body: 'Use Boolean queries like "React AND Node", browse AI recommendations, and organize talent in Shortlist Folders.',
        },
        te: {
          title: 'రెస్‌డెక్స్ అభ్యర్థుల శోధన',
          body: 'బూలియన్ సెర్చ్ మరియు AI సూచనలతో సరైన అభ్యర్థులను కనుగొనండి.',
        },
      },
      {
        id: 'emp-int',
        target: 'nav-interviews',
        placement: 'right',
        en: {
          title: 'Interviews & Walk-In Drives',
          body: 'Schedule video, phone, or in-person interviews and publish regional walk-in drives with instant candidate alerts.',
        },
        te: {
          title: 'ఇంటర్వ్యూలు & వాక్-ఇన్ డ్రైవ్‌లు',
          body: 'ఆన్‌లైన్ లేదా ఆఫ్‌లైన్ ఇంటర్వ్యూలను షెడ్యూల్ చేసి అభ్యర్థులకు వెంటనే తెలియజేయండి.',
        },
      },
      {
        id: 'emp-comp',
        target: 'nav-company',
        placement: 'right',
        en: {
          title: 'Company Trust & Recruiter Team',
          body: 'Keep company profile & verification updated and invite HR teammates with custom hiring permissions.',
        },
        te: {
          title: 'కంపెనీ వివరాలు & రిక్రూటర్ టీమ్',
          body: 'మీ సంస్థ ప్రొఫైల్‌ను అప్‌డేట్ చేసి హెచ్‌ఆర్ టీమ్ సభ్యులను ఆహ్వానించండి.',
        },
      },
    ],
  },
};

export const COACH_MARKS: Record<CoachMarkDef['id'], CoachMarkDef> = {
  cm_profile_ats: {
    id: 'cm_profile_ats',
    target: 'cm-profile-ats',
    placement: 'bottom',
    en: {
      title: 'Tip: Use AI Resume Builder & ATS Tailor',
      body: 'Switch here anytime to build a clean multi-template resume and score it against target job descriptions.',
    },
    te: {
      title: 'చిట్కా: AI రెజ్యూమ్ బిల్డర్ ఉపయోగించండి',
      body: 'మీ రెజ్యూమ్‌ను ATS కోసం తనిఖీ చేసి మెరుగుపరచుకోవడానికి ఇక్కడ క్లిక్ చేయండి.',
    },
  },
  cm_profile_privacy: {
    id: 'cm_profile_privacy',
    target: 'cm-profile-privacy',
    placement: 'left',
    en: {
      title: 'Control Who Sees Your Contact Info',
      body: 'Verified employers can reach you faster when phone and email sharing is active, or limit visibility anytime.',
    },
    te: {
      title: 'మీ కాంటాక్ట్ గోప్యత నియంత్రించండి',
      body: 'ధృవీకరించబడిన సంస్థలు మిమ్మల్ని త్వరగా సంప్రదించడానికి ఫోన్/ఇమెయిల్ షేరింగ్ ఆన్ చేయండి.',
    },
  },
  cm_perf_gauge: {
    id: 'cm_perf_gauge',
    target: 'cm-perf-gauge',
    placement: 'left',
    en: {
      title: '5-Pillar Activity Level Score',
      body: 'Your score rises automatically as you complete your profile, add a resume, apply to jobs, and reply to recruiters.',
    },
    te: {
      title: '5-అంశాల యాక్టివిటీ స్కోర్',
      body: 'మీ ప్రొఫైల్ పూర్తి చేసి ఉద్యోగాలకు దరఖాస్తు చేసే కొద్దీ ఈ స్కోర్ పెరుగుతుంది.',
    },
  },
  cm_pipeline_funnel: {
    id: 'cm_pipeline_funnel',
    target: 'cm-pipeline-funnel',
    placement: 'bottom',
    en: {
      title: 'Per-Job Hiring Funnel & Split View',
      body: 'See how many candidates viewed, saved, and applied to each role — click any applicant card to inspect their full profile on the right.',
    },
    te: {
      title: 'జాబ్ ఫన్నెల్ & పూర్తి అభ్యర్థి వివరాలు',
      body: 'ప్రతి ఉద్యోగానికి వచ్చిన వీక్షణలు, సేవ్‌లు & దరఖాస్తులను చూసి కుడి వైపున పూర్తి వివరాలు పరిశీలించండి.',
    },
  },
  cm_postjob_ai: {
    id: 'cm_postjob_ai',
    target: 'cm-postjob-ai',
    placement: 'left',
    en: {
      title: 'Generate Structured Job Descriptions with AI',
      body: 'Click AI Description Helper to draft clean Responsibilities, Requirements, Benefits, and matched Skills in seconds.',
    },
    te: {
      title: 'AI తో ఉద్యోగ వివరణ తయారు చేయండి',
      body: 'AI సహాయంతో బాధ్యతలు, అర్హతలు మరియు నైపుణ్యాలను క్షణాల్లో తయారు చేసుకోండి.',
    },
  },
};

