import Link from "next/link";
import { readPersonalProfile } from "@/features/identity/server/repository";
import { ProfileForm } from "@/features/identity/ui/profile-form";
import { WorkspaceIcon } from "@/components/workspace-icon";
import { ButtonLink } from "@/components/reading-ui";
import { ResumeList } from "@/features/reading/resume-list";
import { dashboardData, withLearning } from "@/features/learning/server";
import {
  LearningNav,
  Overview,
  Recent,
  Recommended,
} from "@/features/learning/components";

export const metadata = { title: "Không gian học tập cá nhân" };
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const profile = await readPersonalProfile().catch(() => null);
  const data = profile ? await withLearning(dashboardData).catch(() => null) : null;
  return (
    <div className="section-space dashboard-layout">
      <header className="dashboard-header">
        <div className="stack">
          <h1>Không gian học tập cá nhân</h1>
          <ButtonLink href="/reading?kind=full_reading">
            Bắt đầu Full Reading <WorkspaceIcon name="arrow" />
          </ButtonLink>
        </div>
        {data && (
          <section className="dashboard-goal" aria-label="Mục tiêu Reading">
            <div className="section-title">
              <h2><WorkspaceIcon name="target" /> Mục tiêu Reading</h2>
              <a href="#reading-goal">Cài đặt</a>
            </div>
            <p className="goal-values"><strong>{data.stats.latest_score ?? "—"}</strong><span> / {data.stats.goal ?? "—"}</span></p>
            <p>Điểm gần nhất / Mục tiêu</p>
            {data.stats.goal !== null && data.stats.latest_score !== null && (
              <>
                <progress aria-label="Tiến độ đến mục tiêu Reading"
                  value={Math.min(data.stats.goal, data.stats.latest_score)} max={data.stats.goal} />
                <p>{data.stats.latest_score >= data.stats.goal
                  ? "Đã đạt mục tiêu."
                  : "Còn " + (data.stats.goal - data.stats.latest_score) + " điểm ước tính."}</p>
              </>
            )}
          </section>
        )}
      </header>
      <LearningNav />
      <section className="stack">
        <div className="section-title">
          <h2>Luyện từng Part</h2>
          <Link className="text-link" href="/dashboard/wrong-answers">Luyện lại câu sai</Link>
        </div>
        <div className="dashboard-quick">
          {["Hoàn thành câu", "Hoàn thành đoạn văn", "Đọc hiểu"].map((label, index) => (
            <Link key={label} className="card quick-part" href={"/reading?part=" + (index + 5)}>
              <span className="quick-part-icon"><WorkspaceIcon name="book" /></span>
              <span><strong>Luyện Part {index + 5}</strong><small>{label}</small></span>
              <WorkspaceIcon name="arrow" />
            </Link>
          ))}
        </div>
      </section>
      <ResumeList items={data?.resumable} />
      {data ? (
        <>
          <Overview stats={data.stats} goal={false} />
          <section className="card stack">
            <h2>Tiến độ ôn Reading</h2>
            <div className="actions">
              <Link className="text-link" href="/dashboard/wrong-answers">{data.stats.pending_wrong} câu sai cần ôn</Link>
              <Link className="text-link" href="/dashboard/vocabulary">{data.vocabularyCount} từ đã lưu</Link>
            </div>
            {[5,6,7].map(part=>{
              const row=data.stats.parts.find(item=>item.part===part);
              return <div key={part}>
                <strong>Part {part}</strong>
                {row ? <p>{row.counts.correct}/{row.counts.total} câu đúng</p> : <p>Chưa có dữ liệu.</p>}
              </div>;
            })}
          </section>
          <Recommended stats={data.stats} />
          <Recent
            recent={data.recent}
            saved={data.saved}
            vocabulary={data.vocabulary}
          />
        </>
      ) : (
        <p className="notice error" role="alert">
          Chưa tải được dữ liệu học tập. Hãy tải lại trang.
        </p>
      )}
      <section className="card form-card stack" id="reading-goal">
        <h2>Cài đặt cá nhân</h2>
        {profile?.profile ? (
          <ProfileForm initial={profile.profile} />
        ) : (
          <p className="notice">Chờ kết nối PostgreSQL local để tải cài đặt.</p>
        )}
      </section>
    </div>
  );
}
