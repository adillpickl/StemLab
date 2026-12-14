/*
 * Math-Labs worksheet registry (student copies only, no answer keys).
 * Add new sheets with:  python3 tools/add_worksheet.py path/to/file.pdf
 * The tool checks existing classes and topics for close matches before it creates a new one,
 * renders the page previews, and updates this file and assets/worksheet-text.js.
 * This file must stay valid JSON after each "=" (the tool reads and rewrites it).
 */
window.WORKSHEET_SUBJECTS = {
  "Algebra 1": "#2B4C7E",
  "Algebra 2": "#7A4FBF",
  "Geometry": "#0F7C8C",
  "Trigonometry": "#D2553F",
  "Business Math": "#C98A06"
};

window.MATH_LABS_WORKSHEETS = [
  {"title":"Adding & Subtracting Polynomials","subject":"Algebra 1","topic":"Polynomial operations","level":"Mixed","problems":24,"file":"adding_subtracting_polynomials.pdf","notes":"Self-guided: lessons, worked examples, hints, check-yourself boxes. Ends with two-variable and missing-polynomial challenges."},
  {"title":"Adding & Subtracting Polynomials (Easier)","subject":"Algebra 1","topic":"Polynomial operations","level":"Easy","problems":28,"file":"adding_subtracting_polynomials_easier.pdf","notes":"Self-guided, x terms first, then x². One level per page."},
  {"title":"Adding & Subtracting Polynomials (Visual)","subject":"Algebra 1","topic":"Polynomial operations","level":"Easy","problems":28,"file":"adding_subtracting_polynomials_visual.pdf","notes":"Same problems as the easier version, with color-coded like-term diagrams instead of text lessons."},
  {"title":"Substitution and Elimination","subject":"Algebra 1","topic":"Systems of equations","level":"Easy to medium","problems":24,"file":"substitution_elimination.pdf","notes":"Elimination sorted by case: just add, multiply by −1, multiply one equation, multiply both."},
  {"title":"Solving Systems by Substitution","subject":"Algebra 1","topic":"Systems of equations","level":"Mixed","problems":24,"file":"systems_substitution.pdf","notes":"Easy → challenge. Includes y on both sides, fractions, no/infinite solutions, ticket and store word problems."},
  {"title":"Inverse Variation Practice","subject":"Algebra 1","topic":"Direct & inverse variation","level":"Easy","problems":24,"file":"inverse_variation_practice.pdf","notes":"y = k/x: find k, missing values, tables, word problems. Mostly whole-number answers."},
  {"title":"Inverse Functions Practice · Set 3","subject":"Algebra 1","topic":"Inverse functions","level":"Easy to medium","problems":26,"file":"inverse_functions_practice_set3.pdf","notes":"Parts A–C only: algebraic inverses, coordinate points, tables."},
  {"title":"Inverse Functions: Easy to Medium","subject":"Algebra 1","topic":"Inverse functions","level":"Easy to medium","problems":18,"file":"inverse_functions_easy_medium.pdf","notes":"One- and two-step inverses, points and tables, composition, graph reflection over y = x, gym word problem."},
  {"title":"Piecewise: Pick the Piece, Then Plug In","subject":"Algebra 1","topic":"Piecewise functions","level":"Easy to medium","problems":13,"file":"piecewise_pick_and_plug.pdf","notes":"Which piece? tables, plug in with parentheses, find-the-mistake error analysis."},
  {"title":"Real-World Linear Equations","subject":"Algebra 1","topic":"Linear equations","level":"Medium","problems":17,"file":"real_world_slope_intercept.pdf","notes":"Interpret slope and y-intercept, write equations from scenarios, tables, two graphs, compare rental plans."},
  {"title":"Practice Packet: Rational Equations, Inverses, Variation, Graphing","subject":"Algebra 2","topic":"Mixed review","level":"Easy to medium","problems":50,"file":"practice_packet.pdf","notes":"Four sections: rational equations (no factoring), inverses, direct/inverse variation, graphing squares and roots."},
  {"title":"Properties of Parallelograms","subject":"Geometry","topic":"Quadrilaterals","level":"Medium","problems":17,"file":"parallelograms.pdf","notes":"Four theorems with a visual guide; numbers, algebra, two-variable systems, is-it-a-parallelogram."},
  {"title":"Perpendicular and Angle Bisectors","subject":"Geometry","topic":"Bisectors","level":"Medium to hard","problems":17,"file":"perpendicular_angle_bisectors.pdf","notes":"Visual theorem guide with examples; algebra, coordinates, circumcenter and incenter challenge."},
  {"title":"Triangle Congruence Theorems","subject":"Geometry","topic":"Triangle congruence","level":"Medium","problems":22,"file":"triangle_congruence.pdf","notes":"SSS, SAS, ASA, AAS, HL with marked diagrams; what's missing; algebra."},
  {"title":"Vector Addition with i and j","subject":"Trigonometry","topic":"Vectors","level":"Medium","problems":25,"file":"vectors_i_j.pdf","notes":"i, j notation: add/subtract, then magnitude and direction, then convert and add."},
  {"title":"Vector Addition and Subtraction","subject":"Trigonometry","topic":"Vectors","level":"Medium","problems":34,"file":"vector_addition.pdf","notes":"Visual tip-to-tail, component form, magnitude/direction, adding with sin and cos."},
  {"title":"Sine & Cosine: Phase and Vertical Shifts","subject":"Trigonometry","topic":"Graphing sine & cosine","level":"Medium to hard","problems":20,"file":"sine_cosine_shifts.pdf","notes":"Full feature table, graphing with midlines, equations from graphs."},
  {"title":"Graphing Cosine: Amplitude & Period","subject":"Trigonometry","topic":"Graphing sine & cosine","level":"Medium","problems":18,"file":"graphing_cosine_amplitude_period.pdf","notes":"y = a cos(bx), no shifts."},
  {"title":"Prices, Coins, and Bills","subject":"Business Math","topic":"Money basics","level":"Easy","problems":28,"file":"prices_coins_bills.pdf","notes":"Prices numbers ↔ words. Counting money, fewest coins, making change, writing checks."}
];
