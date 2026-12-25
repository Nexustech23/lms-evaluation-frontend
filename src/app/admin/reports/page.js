"use client";

import dynamic from 'next/dynamic';
import {useTranslations} from 'next-intl';

function LoadingReports() {
  const t=useTranslations('reports');
  return <p role="status" style={{padding:24,color:'#526e82'}}>{t('state.loading')}</p>;
}

// Load the authenticated workspace and its route CSS together. No report data
// is server-rendered, and late protected-layout styles must not block hydration.
const ReportsWorkspace=dynamic(()=>import('./reportsHome'),{ssr:false,loading:LoadingReports});

export default function Page(){return <ReportsWorkspace/>;}
