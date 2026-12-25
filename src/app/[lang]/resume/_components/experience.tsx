"use client";

import {
  Card,
  CardContent,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Tag,
} from "@landing-page/design-system";
import { Trans } from "@lingui/react/macro";
import { CollapsibleList } from "@/app/[lang]/resume/_components/collapsible-list";
import H2 from "@/app/[lang]/resume/_components/h2";
import {
  type Project,
  useExperience,
} from "@/app/[lang]/resume/hooks/use-experience";
import { MotionDiv } from "@/components/ui/motion/motion-div";

function ProjectCard({ project }: { project: Project }) {
  return (
    <Card className="transition-shadow hover:shadow-md">
      <CardContent className="p-6">
        <div className="mb-4">
          <h4 className="mb-2 text-lg font-semibold text-foreground">
            {project.title}
          </h4>
          {project.link && (
            <a
              href={project.link}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-primary transition-colors hover:underline"
            >
              {project.link}
            </a>
          )}
        </div>
        <p className="mb-4 text-sm leading-relaxed text-muted-foreground">
          {project.description}
        </p>
        <div className="mb-4">
          <h5 className="mb-2 text-sm font-semibold text-foreground">
            <Trans>Tech Stack</Trans>
          </h5>
          <div className="flex flex-wrap gap-2">
            {project.techStack.split(",").map((tech) => (
              <Tag key={tech} size="compact">
                {tech.trim()}
              </Tag>
            ))}
          </div>
        </div>
        <CollapsibleList
          title={<Trans>Key Responsibilities</Trans>}
          items={project.responsibilities}
        />
      </CardContent>
    </Card>
  );
}

export default function Experience() {
  const { experiences } = useExperience();

  // 准备所有工作经历的内容作为 children 数组
  const experienceContents = experiences.map((experience) => (
    <TabsContent
      key={experience.period}
      value={experience.period}
      className="mt-0"
    >
      <MotionDiv
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6 }}
        className="space-y-6"
      >
        <div className="prose prose-lg p-2 lg:p-4">
          <h3 className="text-xl font-semibold mb-1 text-foreground">
            {experience.company}
          </h3>
          <p className="text-muted-foreground mb-2">
            {experience.position} · {experience.period}
          </p>
        </div>
        <div className="space-y-6">
          {experience.projects.map((project, index) => (
            <ProjectCard key={index} project={project} />
          ))}
        </div>
      </MotionDiv>
    </TabsContent>
  ));

  return (
    <section>
      <H2 delay={0.5}>
        <Trans>Career</Trans>
      </H2>
      <MotionDiv
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.55 }}
        className="w-full"
      >
        <Tabs defaultValue={experiences[0]?.period ?? ""} className="w-full">
          <TabsList className="relative mb-6 max-w-full justify-start overflow-x-auto">
            {experiences.map((experience) => (
              <TabsTrigger
                key={experience.period}
                value={experience.period}
                className="rounded-full"
                onClick={(event) => {
                  event.currentTarget.scrollIntoView({
                    // @ts-ignore https://developer.mozilla.org/en-US/docs/Web/API/Element/scrollIntoView#container
                    container: "nearest",
                    behavior: "smooth",
                    inline: "center",
                  });
                }}
              >
                {experience.period}
              </TabsTrigger>
            ))}
          </TabsList>
          {experienceContents}
        </Tabs>
      </MotionDiv>
    </section>
  );
}
