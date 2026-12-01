/** Site-wide details. Edit these in one place. */
export const site = {
  name: 'Aamir Zoomkawala',
  title: 'Product designer',
  description:
    'Aamir Zoomkawala is a product designer at Taptap Send, previously Ledger. Clear, considered user experiences with measurable business impact.',
  experience: [
    { company: 'Taptap Send', period: '2024 – present' },
    { company: 'Ledger', period: '2021 – 2024' },
  ],
  about: [
    'I’m a hybrid product designer, manager and engineer of 7 years.',
    'I design clear, considered user experiences that have measurable business impact',
  ],
  email: 'aamir.zoomkawala@gmail.com',
  linkedin: 'https://www.linkedin.com/in/aamirzoomkawala/',
  resume: '/files/aamir-zoomkawala-resume.pdf', // relative to the site base
  bookingUrl: '', // Google Calendar booking page — falls back to email until set
} as const;
