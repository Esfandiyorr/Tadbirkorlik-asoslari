'use client';
import { useApp } from './provider';
import { DaftarHome } from './daftar-home';
import { useOpenLesson, sortedLessons } from './course-bits';
import { HomeCourses, StudyTip, AchievementsPreview } from './home-blocks';

export function DaftarEntry() {
  const { data } = useApp(),
    open = useOpenLesson();
  return (
    <DaftarHome
      lessons={sortedLessons(data!)}
      open={open}
      courses={<HomeCourses />}
      tips={
        <>
          <StudyTip />
          <AchievementsPreview />
        </>
      }
    />
  );
}
