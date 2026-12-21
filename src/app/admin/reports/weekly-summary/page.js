import {redirect} from "next/navigation";

// Keep saved links working and retain their academic scope or saved-email ID.
export default async function WeeklySummaryPage({searchParams}) {
  const values=await searchParams;
  const query=new URLSearchParams(Object.entries(values||{}).filter(([,value])=>typeof value==="string")).toString();
  redirect("/admin/reports/automated-email-reporting"+(query?"?"+query:""));
}
