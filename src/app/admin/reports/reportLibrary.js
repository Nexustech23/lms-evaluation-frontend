"use client";

import {useContext, useEffect, useMemo, useRef, useState} from 'react';
import {usePathname, useSearchParams} from 'next/navigation';
import Link from 'next/link';
import {useLocale, useTranslations} from 'next-intl';
import {ArrowRight, ArrowUpRight, BookOpen, Building2, ChartNoAxesCombined, ChevronLeft, ChevronRight, Grid2X2, List, Search, Star, Target, Users, X, FileText, ClipboardCheck, TrendingUp, FileQuestion, GraduationCap, ListTree, Network, PieChart, Layers, SlidersHorizontal, ClipboardList, FolderKanban, Award, ArrowRightLeft, MessageSquare, Combine, UserCheck, CalendarDays, ShieldCheck, Gauge, Archive, Mail, PanelsTopLeft} from 'lucide-react';
import {AuthContext} from '@/app/AuthContext';
import {useScope} from './scope';
import {REPORTS, CATEGORIES, SUGGESTED, cleanPreferences, libraryQuery, libraryRows, libraryState, pageRows, preferenceKey, reportHref, reportMatches} from './reportLibraryModel';
import s from './reportLibrary.module.css';

const ICONS={all:Grid2X2,outcomes:Target,students:ChartNoAxesCombined,curriculum:BookOpen,faculty:Users,administration:Building2};
const REPORT_ICONS={
  'result-analysis':ChartNoAxesCombined,'backlog-at-risk':Users,attainment:Target,'outcome-heatmap':Grid2X2,'outcome-trends':TrendingUp,
  'paper-quality':FileQuestion,'academic-performance-index':GraduationCap,'course-outcome-register':BookOpen,'programme-outcome-register':FileText,
  'course-po-matrix':Network,'credit-distribution':PieChart,'curriculum-structure':ListTree,'consolidated-co':Layers,
  'assessment-methodology':SlidersHorizontal,'continuous-assessment':ClipboardList,'student-projects':FolderKanban,'graduation-success':Award,
  'direct-po':ArrowRightLeft,'pso-attainment':Target,'indirect-po':MessageSquare,'final-po':Combine,'faculty-performance':UserCheck,
  'faculty-teaching-load':CalendarDays,'course-pass-percentage':ChartNoAxesCombined,'data-check':ShieldCheck,board:ClipboardCheck,
  scorecard:Gauge,packs:Archive,digest:Mail,'by-view':PanelsTopLeft,
};
const reportIcon=r=>REPORT_ICONS[r.id]||ICONS[r.category];
const EMPTY={pins:[],recent:[]};

export default function ReportLibrary(){
  const t=useTranslations('reports.library'),catalogue=useTranslations('reports.catalogue'),byView=useTranslations('byView'),locale=useLocale();
  const {user}=useContext(AuthContext),scope=useScope(),url=useSearchParams(),pathname=usePathname(),account=preferenceKey(user);
  const urlText=url.toString();
  const [state,setState]=useState(()=>libraryState(url)),[small,setSmall]=useState(false),[preferences,setPreferences]=useState({key:null,...EMPTY}),[selected,setSelected]=useState(null),[sessionOnly,setSessionOnly]=useState(false),[quickOpen,setQuickOpen]=useState(false);
  const dialog=useRef(null),detailTitle=useRef(null),searchInput=useRef(null);
  const prefs=preferences.key===account?preferences:EMPTY;
  const labels=useMemo(()=>Object.fromEntries(REPORTS.map(r=>[r.id,{name:r.id==='by-view'?byView('title'):r.id==='backlog-at-risk'?t('backlogName'):catalogue(r.label),description:t(`summaries.${r.id}`)}])),[catalogue,byView,t]);

  useEffect(()=>{
    // Ignore an intermediate router transition while a newer keystroke is already in the URL.
    if(new URLSearchParams(window.location.search).toString()===urlText)setState(libraryState(new URLSearchParams(urlText)));
  },[urlText]);
  useEffect(()=>{const media=window.matchMedia('(max-width:1350px)');const sync=()=>setSmall(media.matches);sync();media.addEventListener('change',sync);return()=>media.removeEventListener('change',sync);},[]);
  useEffect(()=>{
    setSessionOnly(false);setSelected(null);dialog.current?.close();
    let value=EMPTY;
    try{if(account)value=cleanPreferences(JSON.parse(localStorage.getItem(account)||'null'));}catch{setSessionOnly(true);}
    setPreferences({key:account,...value});
    const sync=e=>{if(e.key===account||e.key===null){try{setPreferences({key:account,...cleanPreferences(JSON.parse(e.newValue||'null'))});}catch{}}};
    window.addEventListener('storage',sync);return()=>window.removeEventListener('storage',sync);
  },[account]);
  useEffect(()=>{
    const shortcut=e=>{if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!dialog.current?.open&&!e.target?.closest?.('input,textarea,select,[contenteditable="true"]')){e.preventDefault();searchInput.current?.focus();}};
    window.addEventListener('keydown',shortcut);return()=>window.removeEventListener('keydown',shortcut);
  },[]);
  useEffect(()=>{if(selected){if(!dialog.current.open)dialog.current.showModal();dialog.current.scrollTop=0;detailTitle.current?.focus({preventScroll:true});}},[selected]);

  function change(values){const query=libraryQuery(window.location.search,values);window.history.replaceState(null,'',`${pathname}${query?'?'+query:''}${window.location.hash}`);setState(libraryState(new URLSearchParams(query)));}
  function updatePrefs(fn){
    const next=cleanPreferences(fn(prefs));
    setPreferences({key:account,...next});
    // Persist before a report link can unmount this library.
    if(account){try{localStorage.setItem(account,JSON.stringify(next));}catch{setSessionOnly(true);}}
  }
  function togglePin(id){updatePrefs(p=>({...p,pins:p.pins.includes(id)?p.pins.filter(x=>x!==id):p.pins.length<6?[...p.pins,id]:p.pins}));}
  function opened(id){updatePrefs(p=>({...p,recent:[id,...p.recent.filter(x=>x!==id)]}));}
  const matches=libraryRows(state,labels,prefs.recent,locale),slice=pageRows(matches,state.page,small?4:6),quick=(prefs.pins.length?prefs.pins:SUGGESTED).map(id=>REPORTS.find(r=>r.id===id));
  const report=REPORTS.find(r=>r.id===selected),related=report?REPORTS.filter(r=>r.category===report.category&&r.id!==report.id).slice(0,2):[];
  const counts=Object.fromEntries(CATEGORIES.map(category=>[category,REPORTS.filter(r=>(category==='all'||r.category===category)&&(state.tab!=='recent'||prefs.recent.includes(r.id))&&reportMatches(r,state.search,labels[r.id])).length]));
  const links=(r,className,children)=><Link href={reportHref(r.id,scope.query)} className={className} prefetch={false} onClick={()=>opened(r.id)}>{children}</Link>;
  const close=()=>{dialog.current?.close();setSelected(null);};
  return <section className={s.catalogue} aria-label={t('title')}>
    <div className={s.search}><Search size={20} aria-hidden="true"/><label className={s.srOnly} htmlFor="report-library-search">{t('searchLabel')}</label><input id="report-library-search" ref={searchInput} value={state.search} maxLength={150} placeholder={t('searchPlaceholder')} onChange={e=>change({search:e.target.value,page:1})}/>{state.search&&<button type="button" onClick={()=>{change({search:'',page:1});searchInput.current?.focus();}} aria-label={t('clearSearch')}><X size={16}/></button>}<kbd aria-hidden="true">/</kbd></div>
    <section className={`${s.quick} ${quickOpen?s.quickExpanded:''}`} aria-label={t('quickAccess')}><div className={s.sectionLabel}><Star size={15} aria-hidden="true"/><h2 title={t('pinHint')}>{t('quickAccess')}</h2><button type="button" className={s.quickToggle} aria-expanded={quickOpen} aria-controls="report-library-quick-links" onClick={()=>setQuickOpen(v=>!v)}>{t('quickAccess')}<ChevronRight size={14} aria-hidden="true"/></button><span>{prefs.pins.length?t('pinnedCount',{count:prefs.pins.length}):t('suggested')}</span></div><div id="report-library-quick-links" className={s.quickRows}>{quick.map(r=>{const Icon=reportIcon(r);return <div key={r.id}>{links(r,s.quickLink,<><Icon size={18} aria-hidden="true"/><span>{labels[r.id].name}</span><ArrowRight size={16} aria-hidden="true"/></>)}</div>;})}</div>{(sessionOnly||!account)&&<p className={s.preferenceNote} role="status">{t('sessionOnly')}</p>}</section>
    <div className={s.workspace}>
      <aside className={s.categories} aria-label={t('categoryLabel')}><h2>{t('browseByPurpose')}</h2><div className={s.categoryScroll}>{CATEGORIES.map(category=>{const Icon=ICONS[category];return <button type="button" data-report-category={category} key={category} aria-pressed={state.category===category} onClick={()=>change({category,page:1})}><Icon size={17} aria-hidden="true"/><span>{t(`categories.${category}`)}</span><small>{counts[category]}</small></button>;})}</div><p className={s.railNote}>{t('detailsHint')}</p></aside>
      <div className={s.main}>
        <div className={s.listHeader}><div><h2>{state.search?t('searchResults'):t(`categories.${state.category}`)}</h2><p role="status" aria-live="polite">{t('reportCount',{count:matches.length})}</p></div><div className={s.tools}><label className={s.srOnly} htmlFor="report-library-sort">{t('sortLabel')}</label><select id="report-library-sort" value={state.sort} onChange={e=>change({sort:e.target.value,page:1})}><option value="recommended">{t('recommended')}</option><option value="alpha">{t('alphabetical')}</option></select><div className={s.viewButtons}><button type="button" aria-label={t('cardView')} aria-pressed={state.layout==='cards'} onClick={()=>change({layout:'cards'})}><Grid2X2 size={16}/></button><button type="button" aria-label={t('listView')} aria-pressed={state.layout==='list'} onClick={()=>change({layout:'list'})}><List size={16}/></button></div></div></div>
        <div className={s.tabs} aria-label={t('historyLabel')}><button type="button" aria-pressed={state.tab==='browse'} onClick={()=>change({tab:'browse',page:1})}>{t('browseReports')}</button><button type="button" aria-pressed={state.tab==='recent'} onClick={()=>change({tab:'recent',page:1})}>{t('recentReports')} <span>{prefs.recent.length}</span></button></div>
        {matches.length?<><div className={`${s.grid} ${state.layout==='list'?s.list:''}`} aria-label={t('resultsLabel')}>{slice.rows.map(r=>{const Icon=reportIcon(r),pinned=prefs.pins.includes(r.id),limited=!pinned&&prefs.pins.length>=6;return <article key={r.id} className={s.card} data-category={r.category} data-report={r.id}>
          <div className={s.cardTop}><span className={s.icon}><Icon size={21} aria-hidden="true"/></span><span className={s.type}>{t(`types.${r.type}`)}</span><button type="button" className={s.pin} aria-pressed={pinned} aria-label={t(pinned?'unpin':'pin',{name:labels[r.id].name})} title={limited?t('pinLimit'):t(pinned?'unpin':'pin',{name:labels[r.id].name})} disabled={limited} onClick={()=>togglePin(r.id)}><Star size={18} aria-hidden="true"/></button></div>
          <div className={s.cardCopy}><h3>{links(r,s.title,labels[r.id].name)}</h3><p>{labels[r.id].description}</p></div>
          <div className={s.cardFooter}><button type="button" onClick={()=>setSelected(r.id)} aria-label={t('detailsFor',{name:labels[r.id].name})}>{t('details')}</button>{links(r,s.open,<>{t('openReport')}<ArrowRight size={14} aria-hidden="true"/></>)}</div>
        </article>;})}</div>
        <nav className={s.pager} aria-label={t('paginationLabel')}><span>{t('range',{start:slice.start,end:slice.end,count:matches.length})}</span><div><button type="button" disabled={slice.page===1} aria-label={t('previousPage')} onClick={()=>change({page:slice.page-1})}><ChevronLeft size={16}/></button>{Array.from({length:slice.pages},(_,i)=><button type="button" key={i} aria-label={t('page',{number:i+1})} aria-current={slice.page===i+1?'page':undefined} onClick={()=>change({page:i+1})}>{i+1}</button>)}<button type="button" disabled={slice.page===slice.pages} aria-label={t('nextPage')} onClick={()=>change({page:slice.page+1})}><ChevronRight size={16}/></button></div></nav></>:<div className={s.empty}><Search size={27} aria-hidden="true"/><h3>{t(state.tab==='recent'&&!prefs.recent.length?'noRecent':'noResults')}</h3><p>{t(state.tab==='recent'&&!prefs.recent.length?'noRecentHint':'noResultsHint')}</p><button type="button" onClick={()=>change({search:'',category:'all',tab:'browse',page:1})}>{t('showAll')}</button></div>}
      </div>
    </div>
    <dialog ref={dialog} className={s.drawer} aria-labelledby="report-library-detail-title" onClose={()=>setSelected(null)} onCancel={close}><header><span>{t('aboutReport')}</span><button type="button" aria-label={t('closeDetails')} onClick={close}><X size={18}/></button></header>{report&&<div className={s.drawerBody}><span className={s.detailCategory}>{t(`categories.${report.category}`)} · {t(`types.${report.type}`)}</span><h2 id="report-library-detail-title" ref={detailTitle} tabIndex={-1}>{labels[report.id].name}</h2><p>{labels[report.id].description}</p><h3>{t('inputsTitle')}</h3><ul><li>{t(`inputs.${report.category}.scope`)}</li><li>{t(`inputs.${report.category}.evidence`)}</li></ul><h3>{t('interpretationTitle')}</h3><p>{t('interpretationHint')}</p>{related.length>0&&<><h3>{t('relatedReports')}</h3><div className={s.related}>{related.map(r=><button type="button" key={r.id} onClick={()=>setSelected(r.id)}>{labels[r.id].name}<ArrowRight size={15} aria-hidden="true"/></button>)}</div></>}{links(report,s.openDetail,<>{t('openReport')}<ArrowUpRight size={17} aria-hidden="true"/></>)}</div>}</dialog>
  </section>;
}
