import type { RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'Home',
    component: () => import('@/views/HomeView.vue'),
    meta: {
      title: 'Amplitude - Learn Baritone Ukulele',
      description: 'AI-powered baritone ukulele learning with real-time feedback',
    },
  },
  {
    path: '/search',
    name: 'Search',
    component: () => import('@/views/SearchView.vue'),
    meta: {
      title: 'Search Songs - Amplitude',
      description: 'Find and learn your favorite songs on baritone ukulele',
    },
  },
  {
    path: '/progressions',
    name: 'Progressions',
    component: () => import('@/views/ProgressionsView.vue'),
    meta: {
      title: 'Chord Progressions - Amplitude',
      description: 'Master essential chord progressions for baritone ukulele',
    },
  },
  {
    path: '/tuner',
    name: 'Tuner',
    component: () => import('@/views/TunerView.vue'),
    meta: {
      title: 'Tuner - Amplitude',
      description: 'High-accuracy tuner for baritone ukulele (D-G-B-E)',
    },
  },
  {
    path: '/practice/:songId?',
    name: 'Practice',
    component: () => import('@/views/PracticeView.vue'),
    props: true,
    meta: {
      title: 'Practice - Amplitude',
      description: 'Practice with real-time feedback and computer vision guidance',
    },
  },
  {
    path: '/song/:id',
    name: 'SongDetail',
    component: () => import('@/views/SongDetailView.vue'),
    props: true,
    meta: {
      title: 'Song Details - Amplitude',
    },
  },
  {
    path: '/progression/:id',
    name: 'ProgressionDetail',
    component: () => import('@/views/ProgressionDetailView.vue'),
    props: true,
    meta: {
      title: 'Progression Details - Amplitude',
    },
  },
  {
    path: '/settings',
    name: 'Settings',
    component: () => import('@/views/SettingsView.vue'),
    meta: {
      title: 'Settings - Amplitude',
      description: 'Configure your learning experience',
    },
  },
  {
    path: '/nexus',
    name: 'Nexus',
    component: () => import('@/views/NexusView.vue'),
    meta: {
      title: 'Nexus Sound Machine - Amplitude',
      description: 'Create music with 3D drag-and-drop sound blocks',
    },
  },
  {
    path: '/about',
    name: 'About',
    component: () => import('@/views/AboutView.vue'),
    meta: {
      title: 'About - Amplitude',
      description: 'Learn about the AI-powered ukulele learning system',
    },
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'NotFound',
    component: () => import('@/views/NotFoundView.vue'),
    meta: {
      title: 'Page Not Found - Amplitude',
    },
  },
];

export default routes;
