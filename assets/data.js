/* ============================================================
   Pharmacoevidence — Zanidatamab mBC HEOR Live Tracker
   SIMULATED PROGRAMME DATA — every figure is illustrative.

   This file is the single place to edit each reporting cycle.
   Schema (per cycle snapshot):
     week          — the "today" week of the snapshot (1–52)
     lastUpdated   — display date for the title bar
     blocks[]      — id, name, short, startWeek, endWeek,
                     complete (0–100, effort-weighted),
                     budgetK / spentK (USD thousands),
                     color (bar colour on the Gantt)
     deliverables[]— block, name, status, complete, dueWeek,
                     owner, gate? (client sign-off), blockedBy?
                     status ∈ Delivered | In progress | In review |
                              Upcoming | Blocked | Not started
     milestones[]  — week, label, block,
                     type ∈ client | dependency,
                     done (true once delivered)
     risks[]       — risk, block, severity (red|amber|green),
                     status (Open|Watch|Closed), mitigation
     burn          — planned[] and actual[] cumulative spend
                     as {w: week, v: USD thousands}
   RAG is NOT stored — it is computed in app.js from these
   numbers (see CONFIG.thresholds there).
   ============================================================ */
window.PCE_DATA = {
  programme: {
    title: "Zanidatamab mBC HEOR Programme",
    client: "Jazz Pharmaceuticals",
    totalWeeks: 52
  },

  cycles: {
    /* ---------------- Current snapshot: Week 14 ---------------- */
    current: {
      id: "current",
      label: "Current (Week 14)",
      week: 14,
      lastUpdated: "20 Jul 2026",

      blocks: [
        { id: "b1", name: "Block 1 · Landscape Analysis",   short: "Landscape",    startWeek: 1,  endWeek: 16, complete: 85, budgetK: 90,  spentK: 70, color: "#0F7D74" },
        { id: "b2", name: "Block 2 · Indirect Treatment Comparison", short: "ITC", startWeek: 4,  endWeek: 46, complete: 40, budgetK: 180, spentK: 60, color: "#1B5E92" },
        { id: "b3", name: "Block 3 · Economic Modelling",   short: "Modelling",    startWeek: 2,  endWeek: 44, complete: 30, budgetK: 325, spentK: 95, color: "#0B2447" },
        { id: "b4", name: "Block 4 · Value Communication",  short: "Value Comms",  startWeek: 8,  endWeek: 48, complete: 12, budgetK: 140, spentK: 15, color: "#5B8FB5" },
        { id: "b5", name: "Block 5 · Field Materials",      short: "Field",        startWeek: 30, endWeek: 52, complete: 0,  budgetK: 60,  spentK: 0,  color: "#9AA6B2" }
      ],

      deliverables: [
        { block: "b1", name: "Clinical SLR",                 status: "Delivered",   complete: 100, dueWeek: 6,  owner: "A. Mehta" },
        { block: "b1", name: "Economic SLR",                 status: "In progress", complete: 80,  dueWeek: 16, owner: "R. Osei" },
        { block: "b1", name: "Humanistic SLR",               status: "In progress", complete: 75,  dueWeek: 16, owner: "L. Fischer" },
        { block: "b1", name: "SLR refresh (targeted)",       status: "Upcoming",    complete: 0,   dueWeek: 16, owner: "A. Mehta" },

        { block: "b2", name: "ITC feasibility assessment",   status: "Delivered",   complete: 100, dueWeek: 12, owner: "S. Kaur" },
        { block: "b2", name: "ITC analysis plan",            status: "In review",   complete: 85,  dueWeek: 16, owner: "S. Kaur" },
        { block: "b2", name: "Pre-readout adjusted ITC",     status: "Upcoming",    complete: 10,  dueWeek: 20, owner: "J. Lindqvist" },
        { block: "b2", name: "Full ITC (post-readout)",      status: "Blocked",     complete: 0,   dueWeek: 40, owner: "S. Kaur", blockedBy: "EmpowHER-303 readout (early Q3 2027)" },
        { block: "b2", name: "ITC updates & maintenance",    status: "Upcoming",    complete: 0,   dueWeek: 46, owner: "J. Lindqvist" },

        { block: "b3", name: "Modelling SAP",                status: "Delivered",   complete: 100, dueWeek: 5,  owner: "M. Delgado", gate: "Jazz gate" },
        { block: "b3", name: "Survival analysis report",     status: "Delivered",   complete: 100, dueWeek: 8,  owner: "M. Delgado" },
        { block: "b3", name: "Utility analysis report",      status: "Delivered",   complete: 100, dueWeek: 10, owner: "T. Nakamura" },
        { block: "b3", name: "Global cost-effectiveness model", status: "In progress", complete: 45, dueWeek: 25, owner: "M. Delgado" },
        { block: "b3", name: "US cost-effectiveness model",  status: "Upcoming",    complete: 0,   dueWeek: 30, owner: "M. Delgado" },
        { block: "b3", name: "Global budget-impact model",   status: "Upcoming",    complete: 0,   dueWeek: 35, owner: "T. Nakamura" },
        { block: "b3", name: "US Total Cost of Care applet", status: "Upcoming",    complete: 0,   dueWeek: 44, owner: "T. Nakamura" },

        { block: "b4", name: "GVD outline",                  status: "Upcoming",    complete: 0,   dueWeek: 22, owner: "E. Brand" },
        { block: "b4", name: "Global Value Dossier",         status: "In progress", complete: 15,  dueWeek: 38, owner: "E. Brand" },
        { block: "b4", name: "AMCP dossier",                 status: "Upcoming",    complete: 0,   dueWeek: 48, owner: "K. Ruiz" },

        { block: "b5", name: "Objection handler & field FAQ", status: "Not started", complete: 0,  dueWeek: 36, owner: "K. Ruiz" },
        { block: "b5", name: "Payer presentation deck",      status: "Not started", complete: 0,   dueWeek: 42, owner: "E. Brand" },
        { block: "b5", name: "Field trainer pack",           status: "Not started", complete: 0,   dueWeek: 46, owner: "K. Ruiz" }
      ],

      milestones: [
        { week: 5,  label: "Modelling SAP (Jazz gate)",  block: "b3", type: "client",     done: true },
        { week: 8,  label: "Survival analysis report",   block: "b3", type: "client",     done: true },
        { week: 10, label: "Utility analysis report",    block: "b3", type: "client",     done: true },
        { week: 12, label: "ITC feasibility assessment", block: "b2", type: "client",     done: true },
        { week: 25, label: "Global CEM delivery",        block: "b3", type: "client",     done: false },
        { week: 30, label: "US CEM delivery",            block: "b3", type: "client",     done: false },
        { week: 35, label: "Global BIM delivery",        block: "b3", type: "client",     done: false },
        { week: 40, label: "EmpowHER-303 readout (external dependency)", block: "b2", type: "dependency", done: false },
        { week: 44, label: "US Total Cost of Care applet", block: "b3", type: "client",   done: false }
      ],

      risks: [
        { risk: "Full ITC gated by EmpowHER-303 readout timing",        block: "b2", severity: "amber", status: "Open",
          mitigation: "Front-load pre-readout adjusted ITC; RWE external-control fallback scoped and costed." },
        { risk: "OS immaturity vs long-term extrapolation requirement", block: "b3", severity: "amber", status: "Open",
          mitigation: "Flexible/spline fits with external validation; surrogacy analysis option on standby." },
        { risk: "US 2L label upside (broader population than base case)", block: "b3", severity: "green", status: "Watch",
          mitigation: "Model built switchable by line of therapy; 2L subgroup pre-costed." },
        { risk: "EQ-5D not collected in EmpowHER-303",                   block: "b3", severity: "green", status: "Closed",
          mitigation: "External utility sources + mapping algorithm agreed with Jazz at SAP gate." }
      ],

      burn: {
        planned: [ {w:0,v:0},{w:2,v:20},{w:4,v:45},{w:6,v:80},{w:8,v:120},{w:10,v:165},{w:12,v:210},{w:14,v:255},{w:16,v:300},{w:18,v:335},{w:20,v:370},{w:22,v:405},{w:24,v:440},{w:26,v:475},{w:28,v:510},{w:30,v:545},{w:32,v:580},{w:34,v:610},{w:36,v:640},{w:38,v:670},{w:40,v:700},{w:42,v:725},{w:44,v:750},{w:46,v:765},{w:48,v:780},{w:50,v:790},{w:52,v:795} ],
        actual:  [ {w:0,v:0},{w:2,v:16},{w:4,v:35},{w:6,v:70},{w:8,v:105},{w:10,v:158},{w:12,v:205},{w:14,v:240} ]
      }
    },

    /* ---------------- Prior snapshot: Week 10 ---------------- */
    previous: {
      id: "previous",
      label: "Last cycle (Week 10)",
      week: 10,
      lastUpdated: "22 Jun 2026",

      blocks: [
        { id: "b1", name: "Block 1 · Landscape Analysis",   short: "Landscape",    startWeek: 1,  endWeek: 16, complete: 70, budgetK: 90,  spentK: 52, color: "#0F7D74" },
        { id: "b2", name: "Block 2 · Indirect Treatment Comparison", short: "ITC", startWeek: 4,  endWeek: 46, complete: 28, budgetK: 180, spentK: 38, color: "#1B5E92" },
        { id: "b3", name: "Block 3 · Economic Modelling",   short: "Modelling",    startWeek: 2,  endWeek: 44, complete: 22, budgetK: 325, spentK: 62, color: "#0B2447" },
        { id: "b4", name: "Block 4 · Value Communication",  short: "Value Comms",  startWeek: 8,  endWeek: 48, complete: 5,  budgetK: 140, spentK: 6,  color: "#5B8FB5" },
        { id: "b5", name: "Block 5 · Field Materials",      short: "Field",        startWeek: 30, endWeek: 52, complete: 0,  budgetK: 60,  spentK: 0,  color: "#9AA6B2" }
      ],

      deliverables: [
        { block: "b1", name: "Clinical SLR",                 status: "Delivered",   complete: 100, dueWeek: 6,  owner: "A. Mehta" },
        { block: "b1", name: "Economic SLR",                 status: "In progress", complete: 55,  dueWeek: 16, owner: "R. Osei" },
        { block: "b1", name: "Humanistic SLR",               status: "In progress", complete: 45,  dueWeek: 16, owner: "L. Fischer" },
        { block: "b1", name: "SLR refresh (targeted)",       status: "Upcoming",    complete: 0,   dueWeek: 16, owner: "A. Mehta" },

        { block: "b2", name: "ITC feasibility assessment",   status: "In progress", complete: 80,  dueWeek: 12, owner: "S. Kaur" },
        { block: "b2", name: "ITC analysis plan",            status: "Upcoming",    complete: 20,  dueWeek: 16, owner: "S. Kaur" },
        { block: "b2", name: "Pre-readout adjusted ITC",     status: "Upcoming",    complete: 0,   dueWeek: 20, owner: "J. Lindqvist" },
        { block: "b2", name: "Full ITC (post-readout)",      status: "Blocked",     complete: 0,   dueWeek: 40, owner: "S. Kaur", blockedBy: "EmpowHER-303 readout (early Q3 2027)" },
        { block: "b2", name: "ITC updates & maintenance",    status: "Upcoming",    complete: 0,   dueWeek: 46, owner: "J. Lindqvist" },

        { block: "b3", name: "Modelling SAP",                status: "Delivered",   complete: 100, dueWeek: 5,  owner: "M. Delgado", gate: "Jazz gate" },
        { block: "b3", name: "Survival analysis report",     status: "Delivered",   complete: 100, dueWeek: 8,  owner: "M. Delgado" },
        { block: "b3", name: "Utility analysis report",      status: "In review",   complete: 90,  dueWeek: 10, owner: "T. Nakamura" },
        { block: "b3", name: "Global cost-effectiveness model", status: "In progress", complete: 15, dueWeek: 25, owner: "M. Delgado" },
        { block: "b3", name: "US cost-effectiveness model",  status: "Upcoming",    complete: 0,   dueWeek: 30, owner: "M. Delgado" },
        { block: "b3", name: "Global budget-impact model",   status: "Upcoming",    complete: 0,   dueWeek: 35, owner: "T. Nakamura" },
        { block: "b3", name: "US Total Cost of Care applet", status: "Upcoming",    complete: 0,   dueWeek: 44, owner: "T. Nakamura" },

        { block: "b4", name: "GVD outline",                  status: "Upcoming",    complete: 0,   dueWeek: 22, owner: "E. Brand" },
        { block: "b4", name: "Global Value Dossier",         status: "In progress", complete: 6,   dueWeek: 38, owner: "E. Brand" },
        { block: "b4", name: "AMCP dossier",                 status: "Upcoming",    complete: 0,   dueWeek: 48, owner: "K. Ruiz" },

        { block: "b5", name: "Objection handler & field FAQ", status: "Not started", complete: 0,  dueWeek: 36, owner: "K. Ruiz" },
        { block: "b5", name: "Payer presentation deck",      status: "Not started", complete: 0,   dueWeek: 42, owner: "E. Brand" },
        { block: "b5", name: "Field trainer pack",           status: "Not started", complete: 0,   dueWeek: 46, owner: "K. Ruiz" }
      ],

      milestones: [
        { week: 5,  label: "Modelling SAP (Jazz gate)",  block: "b3", type: "client",     done: true },
        { week: 8,  label: "Survival analysis report",   block: "b3", type: "client",     done: true },
        { week: 10, label: "Utility analysis report",    block: "b3", type: "client",     done: false },
        { week: 12, label: "ITC feasibility assessment", block: "b2", type: "client",     done: false },
        { week: 25, label: "Global CEM delivery",        block: "b3", type: "client",     done: false },
        { week: 30, label: "US CEM delivery",            block: "b3", type: "client",     done: false },
        { week: 35, label: "Global BIM delivery",        block: "b3", type: "client",     done: false },
        { week: 40, label: "EmpowHER-303 readout (external dependency)", block: "b2", type: "dependency", done: false },
        { week: 44, label: "US Total Cost of Care applet", block: "b3", type: "client",   done: false }
      ],

      risks: [
        { risk: "Full ITC gated by EmpowHER-303 readout timing",        block: "b2", severity: "amber", status: "Open",
          mitigation: "Front-load pre-readout adjusted ITC; RWE external-control fallback scoped and costed." },
        { risk: "OS immaturity vs long-term extrapolation requirement", block: "b3", severity: "amber", status: "Open",
          mitigation: "Flexible/spline fits with external validation; surrogacy analysis option on standby." },
        { risk: "US 2L label upside (broader population than base case)", block: "b3", severity: "green", status: "Watch",
          mitigation: "Model built switchable by line of therapy; 2L subgroup pre-costed." },
        { risk: "EQ-5D not collected in EmpowHER-303",                   block: "b3", severity: "amber", status: "Open",
          mitigation: "External utility sources under review; mapping algorithm to be agreed at SAP gate." }
      ],

      burn: {
        planned: [ {w:0,v:0},{w:2,v:20},{w:4,v:45},{w:6,v:80},{w:8,v:120},{w:10,v:165},{w:12,v:210},{w:14,v:255},{w:16,v:300},{w:18,v:335},{w:20,v:370},{w:22,v:405},{w:24,v:440},{w:26,v:475},{w:28,v:510},{w:30,v:545},{w:32,v:580},{w:34,v:610},{w:36,v:640},{w:38,v:670},{w:40,v:700},{w:42,v:725},{w:44,v:750},{w:46,v:765},{w:48,v:780},{w:50,v:790},{w:52,v:795} ],
        actual:  [ {w:0,v:0},{w:2,v:16},{w:4,v:35},{w:6,v:70},{w:8,v:105},{w:10,v:158} ]
      }
    }
  }
};
