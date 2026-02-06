import type { PhaseData } from '../types'

export const WORKFLOW_STATES = [
  { id: 'THESIS_INTAKE', label: 'Analyze', icon: '1', description: 'Analyzing your invention' },
  { id: 'KILL_QUERY_GENERATION', label: 'Research', icon: '2', description: 'Planning prior art search' },
  { id: 'SEARCH_EXECUTION', label: 'Search', icon: '3', description: 'Searching prior art' },
  { id: 'THREAT_ANALYSIS', label: 'Threats', icon: '4', description: 'Analyzing threats' },
  { id: 'CLAIM_DRAFTING', label: 'Draft', icon: '5', description: 'Drafting claims' },
  { id: 'VALIDATION_LOOP', label: 'Validate', icon: '6', description: 'Validating claims' },
  { id: 'DOCUMENT_COMPILATION', label: 'Compile', icon: '7', description: 'Compiling document' },
]

export const STATUS_LABELS: Record<string, { label: string; color: string; dotClass: string }> = {
  'THESIS_INTAKE': { label: 'Analyzing...', color: 'var(--warning)', dotClass: 'analyzing' },
  'KILL_QUERY_GENERATION': { label: 'Researching...', color: 'var(--warning)', dotClass: 'analyzing' },
  'SEARCH_EXECUTION': { label: 'Searching...', color: 'var(--warning)', dotClass: 'analyzing' },
  'THREAT_ANALYSIS': { label: 'Analyzing...', color: 'var(--warning)', dotClass: 'analyzing' },
  'CLAIM_DRAFTING': { label: 'Drafting...', color: 'var(--warning)', dotClass: 'analyzing' },
  'VALIDATION_LOOP': { label: 'Validating...', color: 'var(--warning)', dotClass: 'validating' },
  'DOCUMENT_COMPILATION': { label: 'Compiling...', color: 'var(--warning)', dotClass: 'analyzing' },
  'COMPLETED': { label: 'Complete', color: 'var(--success)', dotClass: 'complete' },
  'completed': { label: 'Complete', color: 'var(--success)', dotClass: 'complete' },
  'paused': { label: 'Paused', color: 'var(--accent)', dotClass: 'paused' },
  'cancelled': { label: 'Cancelled', color: 'var(--text-secondary)', dotClass: 'paused' },
  'error': { label: 'Error', color: 'var(--error)', dotClass: 'error' },
  'in_progress': { label: 'In Progress', color: 'var(--warning)', dotClass: 'analyzing' },
  'draft': { label: 'Draft', color: 'var(--text-secondary)', dotClass: 'paused' },
}

export const RESEARCH_TIERS = [
  {
    id: 'quick',
    price: 2,
    label: 'Quick',
    drafts: 3,
    strikes: 5,
    retries: 2,
    features: [
      '3 draft attempts',
      '5 validation strikes',
      'Good for initial check'
    ]
  },
  {
    id: 'standard',
    price: 10,
    label: 'Standard',
    recommended: true,
    drafts: 7,
    strikes: 7,
    retries: 3,
    features: [
      '7 draft attempts',
      'Full 7-strike validation',
      'Balanced cost/coverage'
    ]
  },
  {
    id: 'deep',
    price: 30,
    label: 'Deep',
    drafts: 10,
    strikes: 7,
    retries: 3,
    features: [
      '10 draft attempts',
      'Max retry depth',
      'Best for complex IP'
    ]
  }
]

export const LEGAL_TERMS = [
  'comprising',
  'consisting of',
  'consisting essentially of',
  'wherein',
  'characterized by',
  'further comprising',
  'said',
  'the method of claim',
  'the apparatus of claim',
  'the system of claim'
]

export const STRIKE_ANGLES: Record<number, string> = {
  1: '§102 Anticipation',
  2: '§103 Obviousness',
  3: '§112 Indefiniteness',
  4: 'Aggressive §103',
  5: 'Re-examination',
  6: 'Final §102/§103',
  7: 'Comprehensive Review'
}

export const DEMO_THESIS = `A blockchain-powered toaster that uses machine learning to predict the optimal browning level based on the user's mood, detected via facial recognition. The toaster integrates with smart home systems to automatically order bread when supplies run low, and includes an NFT marketplace where users can trade their "toast profiles."`

export const DEMO_PHASE_DATA: PhaseData = {
  thesis: {
    problem: "Existing toasters lack emotional intelligence and fail to adapt browning preferences to user mood states, resulting in suboptimal toast experiences",
    domain: "Smart Kitchen Appliances / IoT / Blockchain Consumer Electronics",
    components: [
      "Facial recognition camera module with emotion detection AI",
      "ML-based browning prediction algorithm trained on mood-toast correlation data",
      "Blockchain ledger for immutable toast preference history",
      "NFT smart contracts for toast profile tokenization",
      "Smart home API integration layer",
      "Automatic bread inventory management system"
    ],
    novelAspects: [
      "First integration of facial emotion recognition with toast browning control",
      "Novel mood-to-browning correlation algorithm",
      "Blockchain-based toast preference immutability (because your toast history matters)",
      "NFT marketplace for trading toast profiles (finally, a use case for NFTs)"
    ],
    priorArtAreas: [
      "Smart toasters with app control",
      "Facial recognition in kitchen appliances",
      "IoT food preparation devices",
      "Blockchain in consumer electronics",
      "Emotion detection in smart home systems"
    ]
  },
  killQueries: {
    web: [
      "smart toaster facial recognition mood detection",
      "AI toaster emotion-based cooking",
      "blockchain kitchen appliance NFT"
    ],
    academic: [
      "emotion recognition food preparation preferences",
      "machine learning toast optimization",
      "affective computing kitchen appliances"
    ],
    patents: [
      "smart toaster camera sensor",
      "mood-based cooking appliance control",
      "blockchain food preparation device"
    ]
  },
  searchResults: {
    total: 47,
    web: 23,
    academic: 12,
    patents: 12,
    topThreats: [
      "US2019/0282063 - Smart toaster with app-based browning control",
      "Samsung Smart Things Kitchen Integration Patent Family",
      "MIT Paper: 'Affective Computing in Food Preparation' (2023)"
    ]
  },
  threatMatrix: {
    high: [
      "US2019/0282063 discloses app-controlled browning but lacks mood detection",
      "Multiple smart home integration patents cover IoT kitchen appliances"
    ],
    medium: [
      "Facial recognition patents in consumer electronics (not kitchen-specific)",
      "General blockchain IoT patents",
      "Emotion detection in smart home contexts"
    ],
    low: [
      "NFT marketplace patents (none in kitchen appliance domain)",
      "Toast profile trading concepts (literally no prior art, shockingly)",
      "Mood-to-browning correlation algorithms"
    ]
  },
  finalVerdict: {
    signal: 'YELLOW_LIGHT',
    draftVersion: 3,
    message: "Claims validated with minor concerns. The mood-detection and NFT marketplace aspects are novel, but integration with smart home systems overlaps with existing IoT patents. Recommend narrowing claims to emotion-based browning control."
  },
  evolution: {
    drafts: [
      {
        version: 1,
        strikes: [
          { strike: 1, attempt: 1, signal: 'RED_LIGHT', criticism: "Claim 1 too broad - 'smart toaster' overlaps with US2019/0282063" },
          { strike: 2, attempt: 1, signal: 'YELLOW_LIGHT', criticism: "Blockchain integration claims need more specificity" }
        ],
        finalSignal: 'RED_LIGHT',
        pivotReason: "Narrowed focus to mood-detection novelty"
      },
      {
        version: 2,
        strikes: [
          { strike: 1, attempt: 1, signal: 'YELLOW_LIGHT', criticism: "Emotion detection claim acceptable but could be stronger" },
          { strike: 2, attempt: 1, signal: 'GREEN_LIGHT', criticism: "NFT marketplace claims are novel and specific" }
        ],
        finalSignal: 'YELLOW_LIGHT',
        pivotReason: null
      }
    ],
    totalStrikes: 4,
    pivots: 1
  }
}

export const DEMO_CLAIMS = JSON.stringify({
  independentClaims: [
    {
      claimNumber: 1,
      preamble: "A smart toasting apparatus with emotion-responsive browning control",
      transition: "comprising",
      body: [
        "a bread chamber with adjustable heating elements",
        "an image capture device positioned to detect user facial features",
        "a processor executing emotion recognition algorithms to determine user mood state from captured facial data",
        "a mood-to-browning correlation engine that maps detected emotional states to optimal toast browning parameters",
        "a control system that automatically adjusts heating element intensity based on the correlated browning parameters"
      ]
    },
    {
      claimNumber: 5,
      preamble: "A method for blockchain-based toast preference management",
      transition: "comprising the steps of",
      body: [
        "capturing user toast browning selections over a plurality of toasting sessions",
        "generating a cryptographic hash of aggregated toast preferences to create a unique toast profile identifier",
        "recording the toast profile identifier on a distributed blockchain ledger",
        "minting a non-fungible token (NFT) representing the user's toast profile",
        "enabling transfer of the NFT to other users via a toast profile marketplace"
      ]
    }
  ],
  dependentClaims: [
    {
      claimNumber: 2,
      parentClaim: 1,
      text: "The apparatus of claim 1, wherein the emotion recognition algorithms detect at least happiness, sadness, anger, and sleepiness mood states."
    },
    {
      claimNumber: 3,
      parentClaim: 1,
      text: "The apparatus of claim 1, further comprising a wireless communication module for integration with smart home systems to trigger automatic bread reordering when inventory falls below a threshold."
    },
    {
      claimNumber: 4,
      parentClaim: 1,
      text: "The apparatus of claim 1, wherein the mood-to-browning correlation engine utilizes a machine learning model trained on historical mood-toast preference data."
    },
    {
      claimNumber: 6,
      parentClaim: 5,
      text: "The method of claim 5, wherein the toast profile NFT includes metadata describing average browning level, preferred bread types, and most frequent toasting times."
    }
  ],
  claimCount: { independent: 2, dependent: 4, total: 6 }
})
