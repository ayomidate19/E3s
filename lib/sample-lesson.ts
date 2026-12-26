import type { LessonContent, LessonInput, SchemeInput, SchemeRow } from "./lesson";

/** Written by hand for the demo. Not AI output and not copied from a curriculum. */
export const SAMPLE_LESSON: { input: LessonInput; content: LessonContent } = {
  input: {
    classLevel: "SS 2", subject: "Physics", term: "First term", week: 5, topic: "Ohm’s law", minutes: 40, sourceName: "", sourceText: "",
    objectives: "State Ohm’s law\nCalculate current, voltage or resistance\nPlot and read a voltage–current graph",
  },
  content: {
    title: "Ohm’s law: how voltage and current are linked",
    objectives: [
      "State Ohm’s law, including the condition that temperature stays constant.",
      "Use V = IR to calculate current, voltage or resistance.",
      "Plot voltage against current and read the resistance from the slope.",
    ],
    materials: ["Two or three 1.5 V dry cells", "A 10 Ω resistor", "Connecting wires and a switch", "Ammeter and voltmeter, or the E3S virtual circuit if there are none", "Graph paper and rulers"],
    introduction: { minutes: 5, text: "Ask: “Why does a torch get dim as the batteries run down?” Take three or four answers, then explain that today’s lesson links the push from the battery (voltage) to the flow in the wire (current)." },
    steps: [
      { title: "Build the circuit", minutes: 10, teacher: "Connect one cell, the resistor, switch and ammeter in series, with the voltmeter across the resistor. Close the switch only while reading.", students: "Draw the circuit in their notes and read both meters aloud." },
      { title: "Collect readings", minutes: 10, teacher: "Add cells one at a time and draw a table for V and I on the board.", students: "Record each pair of readings and look for a pattern." },
      { title: "Plot and explain", minutes: 10, teacher: "Guide students to plot V on the vertical axis and I on the horizontal. State Ohm’s law and show that the slope is the resistance.", students: "Plot the points, draw the best straight line and work out its slope." },
      { title: "Check understanding", minutes: 5, teacher: "Ask two of the assessment questions and correct mistakes with units.", students: "Answer on paper and compare with a partner." },
    ],
    activities: [{ title: "Predict, then test", description: "In groups of four, predict the current for the next voltage before it is measured. Groups explain any difference between their prediction and the reading." }],
    assessment: [
      { question: "State Ohm’s law.", answer: "The current through a conductor is directly proportional to the voltage across it, provided its temperature and other physical conditions stay constant." },
      { question: "A 10 Ω resistor is connected to a 6 V battery. Calculate the current.", answer: "I = V ÷ R = 6 ÷ 10 = 0.6 A" },
      { question: "A current of 0.5 A flows when the voltage is 4 V. Find the resistance.", answer: "R = V ÷ I = 4 ÷ 0.5 = 8 Ω" },
    ],
    homework: ["Two 10 Ω resistors are joined in series to a 6 V battery. Calculate the current.", "Explain why the slope of a voltage–current graph gives the resistance."],
    checks: ["Try the circuit before class and check that the ammeter’s range suits the current.", "Never let students connect a classroom circuit to mains electricity."],
  },
};

export const SAMPLE_SCHEME: { input: SchemeInput; rows: SchemeRow[] } = {
  input: { classLevel: "SS 2", subject: "Physics", term: "First term", weeks: 6, topics: "", sourceName: "", sourceText: "" },
  rows: [
    { week: 1, topic: "Revision and lab safety", objectives: "Recall SI units; state lab safety rules", activities: "Unit-matching cards; safety walk", assessment: "Ten-question quiz" },
    { week: 2, topic: "Electric charge", objectives: "Describe charging by friction", activities: "Rub a plastic pen and pick up paper", assessment: "Short written answers" },
    { week: 3, topic: "Electric current", objectives: "Define current and use I = Q ÷ t", activities: "Act out charge flow as a class", assessment: "Three calculations" },
    { week: 4, topic: "Voltage and cells", objectives: "Explain voltage; connect cells in series", activities: "Measure cells with a voltmeter", assessment: "Label a circuit diagram" },
    { week: 5, topic: "Ohm’s law", objectives: "State the law; use V = IR; plot a graph", activities: "Voltage and current experiment, real or virtual", assessment: "Graph and two calculations" },
    { week: 6, topic: "Resistors in series and parallel", objectives: "Calculate combined resistance", activities: "Compare both circuits in the virtual lab", assessment: "End-of-topic test" },
  ],
};
