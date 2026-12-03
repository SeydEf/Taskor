import { notFound } from "next/navigation";
import {
  formatJalaliAscii,
  formatJalaliDate,
  formatTehranTime,
} from "@/lib/jalali";
import { getProjectDetail } from "@/modules/projects/service";
import { ProjectDetailWorkspace } from "./ProjectDetailWorkspace";

export const dynamic = "force-dynamic";

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const detail = await getProjectDetail(id);
  if (!detail) {
    notFound();
  }

  const { project, attachments, activities, relatedPeople } = detail;

  return (
    <ProjectDetailWorkspace
      project={{
        id: project.id,
        code: project.code,
        name: project.name,
        clientName: project.clientName,
        projectType: project.projectType,
        address: project.address,
        description: project.description,
        startDateJalali: project.startDate
          ? formatJalaliAscii(project.startDate)
          : "",
        expectedEndDateJalali: project.expectedEndDate
          ? formatJalaliAscii(project.expectedEndDate)
          : "",
        actualEndDateJalali: project.actualEndDate
          ? formatJalaliAscii(project.actualEndDate)
          : "",
        startDateLabel: project.startDate
          ? formatJalaliDate(project.startDate)
          : null,
        expectedEndDateLabel: project.expectedEndDate
          ? formatJalaliDate(project.expectedEndDate)
          : null,
        actualEndDateLabel: project.actualEndDate
          ? formatJalaliDate(project.actualEndDate)
          : null,
        status: project.status,
        priority: project.priority,
      }}
      tasks={project.tasks.map((t) => ({
        id: t.id,
        title: t.title,
        statusName: t.status.name,
        statusColor: t.status.color,
        priority: t.priority,
        deadlineLabel: t.deadline ? formatJalaliDate(t.deadline) : null,
        assignees: t.assignees.map(
          (a) => `${a.employee.firstName} ${a.employee.lastName}`
        ),
      }))}
      scheduleEvents={project.scheduleEvents.map((ev) => ({
        id: ev.id,
        title: ev.title,
        dateLabel: formatJalaliDate(ev.eventDate),
        timeRangeLabel:
          ev.startAt && ev.endAt
            ? `${formatTehranTime(ev.startAt)} تا ${formatTehranTime(ev.endAt)}`
            : "بدون ساعت مشخص",
        assignees: ev.assignees.map(
          (a) => `${a.employee.firstName} ${a.employee.lastName}`
        ),
      }))}
      relatedPeople={relatedPeople}
      equipment={project.equipment.map((eq) => ({
        id: eq.id,
        trackingCode: eq.trackingCode,
        name: eq.name,
        serialNumber: eq.serialNumber,
        status: eq.status,
      }))}
      invoices={project.invoices.map((inv) => ({
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
        vendor: inv.vendor,
        amount: inv.amount.toString(),
        status: inv.status,
      }))}
      attachments={attachments}
      activities={activities}
    />
  );
}
