# 0015. Where students stopped, and how lessons start

- **Date:** 2026-12-23
- **Status:** Accepted

## Context
Students study on weak connections and on more than one phone (CAP-5). They must continue where they stopped. We also promised to measure how many lesson plays start without error (OKR-5).

## Decision
- **The place is kept in the student's account**, one row for each lesson. The website sends it every 30 seconds while playing, on pause, when the page closes, and when the internet returns. The last place sent counts, from any device.
- **A lesson is finished** near its end: the last 20 seconds, or the last 5% of a short lesson. It stays finished when it is played again.
- **Only a lesson the person may play can be saved.** One class, `CourseAccess`, says who may open paid lessons. Subscriptions (E05) are added there and nowhere else.
- **Visitors without an account** can play free lessons, but their place is not kept.
- **The choice of sound or video** is kept on the device, because it depends on that phone's connection.
- **How lessons start is only counted:** per day, per version, and as fast (within 3 seconds), slow or failed. No person, lesson or address is stored. Admins see the last 30 days.
- **Links are renewed 10 minutes before they end**, while the lesson plays. iPhones can't change links while playing, so there the lesson loads again at the same place.

## Alternatives
- **Keep the place on the device only:** cheaper, but lost with the phone or browser.
- **Store every play with the student and the error:** better for finding causes, but it is a record of what young people watch. Reconsider if the counts are bad and we can't tell why.
- **Next lesson starts by itself:** it would spend data nobody asked for. There is a button.

## Consequences
- Teachers can't see who watched what. The product has not promised it.
- Anyone can send false play reports. A limit of 3,000 an hour per address keeps the damage small, and nothing else depends on the numbers.
- A student who loses the internet and closes the page before it returns loses the place since the last save.
