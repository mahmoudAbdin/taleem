---
title: "Taleem — Product Brief"
template: brief
version: 1.4.0
status: final
stage: "Self-funded; funding to be sought later"
created: "2026-12-21"
updated: "2026-12-21"
sources:
  - docs/architecture/api-conventions.md
  - docs/decisions/README.md
---

# Taleem — Product Brief

> **Taleem** (تعليم) means *Learning*.

## Executive summary

Sudan has excellent teachers, but a student can only learn from the ones within reach. Today those teachers sell paid courses through contracts with individual schools, so their income is capped by one school, and every student outside that school misses out. There is no online course platform for Sudanese students.

Taleem is an online marketplace where Sudanese teachers publish recorded **video and audio** courses, set their own monthly and annual prices, and build a public profile students can discover, like LinkedIn meets Coursera. Students try lessons free, then subscribe. Taleem keeps 30% of each subscription. It is built for Sudan: local payment providers, and low-data audio for unreliable, expensive internet.

Version 1 serves one sharp group: **Sudan Certificate** students and their subject teachers, on the web. Success after the first exam season means 50 teachers with full courses, 2,000 paying students, and teachers earning more than a school contract pays them. The long-term aim is to become Sudan's national learning platform. The project is self-funded for now, with funding to be sought later.

## Problem

Sudan has very talented teachers who make excellent courses, but most students can't reach them. Today Sudanese students have no online platform for courses.

- Students are limited to the teachers in their own town or school.
- Good teachers can only teach the students who can physically get to them.

[ASSUMPTION: the war that began in April 2023 closed or disrupted many schools and displaced many students and teachers, inside Sudan and abroad. This makes the access gap larger. To verify with sources.]

**How it works today:** good teachers in Sudan don't give their teaching away free on YouTube; they need the income. They sign contracts with schools to run their own paid courses there. So a teacher's income is capped by the students one school can bring, and students outside that school can't join at all.

## Solution

An online platform, web first with a mobile app later, where Sudanese teachers publish courses and students subscribe to them.

- **Teachers** sign up, build a public profile, and upload courses made of **recorded video or audio lessons**. They mark some lessons as **free trial**, and set their own **monthly and annual** subscription prices.
- **Students** sign up, search for teachers and courses, view teacher profiles and trial lessons, and **subscribe** to unlock full courses.
- It feels like **LinkedIn** (professional teacher profiles you can discover) mixed with **Coursera** (structured courses).

**Business model:** Taleem keeps a **30% commission** on every subscription; the teacher receives 70%.

**Payments:** through **local Sudanese payment providers**, since international processors are not an option. [Which providers: to be named.]

## What makes it different

- **Reach:** a student anywhere in Sudan, or abroad, can learn from the best Sudanese teachers, not only from those nearby.
- **Made for Sudan:** Sudanese teachers and students, starting with the Sudan Certificate curriculum.
- **Teacher-owned:** each teacher builds a personal brand and sets their own prices, like a professional profile that earns.
- **Built for Sudan's internet:** connections are unreliable and mobile data is expensive, so audio lessons and low-bandwidth playback come first, not as an afterthought.
- **Versus today's paid courses at schools:** the same kind of paid course, but open to every student in the country rather than one school's, and taught by the teacher students choose.

## Who it serves

| Who | What they want | Great looks like |
|---|---|---|
| **Sudan Certificate students** (first-year focus: secondary students preparing for the national exam, in Sudan and abroad) | Learn from the best teachers in their subjects, whatever their location | Finds a top teacher for their subject, tries a lesson free, subscribes, and keeps learning even on a weak connection |
| **Teachers** (v1: Sudan Certificate subject teachers; university later) | Reach more students and earn more from their teaching | Publishes a course once and earns monthly from students across the country |

[ASSUMPTION: parents often pay for school-age students. To confirm.]

## Success criteria

Measured at the end of the first Sudan Certificate exam season after launch:

| Measure | Target |
|---|---|
| **Teachers publishing** | 50 teachers, each with a full course |
| **Paying students** | 2,000 active subscribers |
| **Teacher earnings** | A typical teacher earns more on Taleem than from one school contract |

The targets are starting points chosen during this brief, not research-based. Revisit them once payment providers and prices are known.

## Scope

**Version 1 delivers**, for **Sudan Certificate** students and teachers:

1. Sign-up and login for teachers and students.
2. Teacher profiles (bio, school or university, subjects, experience, photo, courses) and basic student profiles.
3. Courses made of video or audio lessons, uploaded by teachers and streamed by the platform.
4. Free trial lessons.
5. Monthly and annual subscriptions priced by each teacher, with the 30% platform commission.
6. Search by teacher, course and subject.
7. Access control: trial content is open; full courses need an active subscription.

**Later (not in v1)**

- **Online exams:** teachers publish exams; students buy them separately and get results instantly.
- **Printed books:** students order books through the platform; the books are printed and delivered.
- **Practice assignments:** teachers post homework or extra practice that students work on offline.
- **Teacher Premium:** like LinkedIn Premium, a teacher pays to appear higher in student searches and to see which students viewed their profile.
- **Mobile app** (iOS and Android).
- **Offline downloads** of lessons.
- Other school levels, then university.

## Vision

Taleem becomes **Sudan's national online learning platform**: the place every Sudanese student goes to learn, from school to university.

## Open questions

- Does one subscription unlock **all** of a teacher's courses, or one course?
- **Which local payment providers**, and how are teachers paid out? Currency (SDG?) and price levels?
- Is the 30% commission taken before or after payment fees? On mobile, app stores take their own cut of in-app subscriptions too.
- Language: Arabic first, English second? Right-to-left layout.
- Teacher verification: how do we prove someone is a real teacher?
- "National platform": does that need the Ministry of Education or other official partners?
- **Schools:** partners or competitors? Can a teacher's school contract stop them selling online? Could schools join as a sales channel?
- Social features: following teachers, reviews and ratings, comments, certificates?

## Technical context

Stack and decisions live in [docs/decisions/](decisions/README.md) and [API conventions](architecture/api-conventions.md): NestJS API, Next.js web, Docker, and an API built for a future mobile app.
