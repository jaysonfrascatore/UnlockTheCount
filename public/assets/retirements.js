/* Retirement Tracker data.
   SENATE_2028: the 34 seats up in 2028 and who holds each one starting January 2027.
   RETIREES: members who have announced they won't run again in 2028. Add a row when one does
     (photo = file name in public/photos without the extension, e.g. "Schumer" for photos/Schumer.webp).
   SEAT_CANDIDATES: by state, who has announced a run for the open seat, and who has been reported as a possible candidate. */
window.RT = {
  updated: "2026-12-06",
  SENATE_2028: {
    AL: ["Katie Britt", "R"], AK: ["Lisa Murkowski", "R"], AZ: ["Mark Kelly", "D"], AR: ["John Boozman", "R"],
    CA: ["Alex Padilla", "D"], CO: ["Michael Bennet", "D"], CT: ["Richard Blumenthal", "D"], FL: ["Ashley Moody", "R"],
    GA: ["Raphael Warnock", "D"], HI: ["Brian Schatz", "D"], ID: ["Mike Crapo", "R"], IL: ["Tammy Duckworth", "D"],
    IN: ["Todd Young", "R"], IA: ["Chuck Grassley", "R"], KS: ["Jerry Moran", "R"], KY: ["Rand Paul", "R"],
    LA: ["John Kennedy", "R"], MD: ["Chris Van Hollen", "D"], MO: ["Eric Schmitt", "R"], NV: ["Catherine Cortez Masto", "D"],
    NH: ["Maggie Hassan", "D"], NY: ["Chuck Schumer", "D"], NC: ["Ted Budd", "R"], ND: ["John Hoeven", "R"],
    OH: ["Sherrod Brown", "D"], OK: ["James Lankford", "R"], OR: ["Ron Wyden", "D"], PA: ["John Fetterman", "D"],
    SC: ["Tim Scott", "R"], SD: ["John Thune", "R"], UT: ["Mike Lee", "R"], VT: ["Peter Welch", "D"],
    WA: ["Patty Murray", "D"], WI: ["Ron Johnson", "R"]
  },
  RETIREES: [
    {
      chamber: "senate", state: "NY", name: "Chuck Schumer", party: "D", role: "Senator", photo: "Schumer", date: "2026-12-06",
      bio: "Schumer has represented New York in the Senate since 1999 and has led Senate Democrats since 2017. He served in the U.S. House from 1981 to 1999 and in the New York State Assembly before that. He becomes majority leader in January 2027 and will serve out his term, which ends in January 2029.",
      quote: "It's time to pass the torch",
      sources: [
        ["The Associated Press reported", "https://www.stamfordadvocate.com/news/article/chuck-schumer-not-seek-reelection-2028-bid-oust-22567154.php"],
        ["NBC News confirmed", "https://www.nbcnews.com/politics/politics-news/chuck-schumer-not-seek-re-election-2028-rcna613058"]
      ]
    }
  ],
  SEAT_CANDIDATES: {
    NY: {
      announced: [],
      mentioned: [
        { name: "Alexandria Ocasio-Cortez", party: "D", role: "Representative, NY-14", photo: "Ocasio-Cortez",
          note: "Hasn't said whether she'll run for the seat or for president. She praised Schumer in a statement the morning he announced.",
          src: ["Axios reported", "https://www.axios.com/2026/12/06/chuck-schumer-retire-2028"] }
      ]
    }
  },
  HOUSE_RETIREES: []
};
