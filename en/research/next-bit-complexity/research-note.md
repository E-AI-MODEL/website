# Structural barriers and near-tight generators in next-bit complexity

**Certificates, sparse perturbations and threshold-preserving constructions**

EAI Model research notes · 12 December 2026 · Public review draft, web edition

This note presents the mathematical arguments from the V10–V13 research sequence. It is AI-assisted, not independently peer reviewed or formally verified. Human authorship remains to be confirmed. Neither a solution of P versus NP nor a claim of priority is made.

## 1. Definitions and the equality case

Let $G_n:\{0,1\}^n\to\{0,1\}^{n+1}$ be the length-$n$ restriction of a uniform polynomial-time map. Put $L=n+1$, $N=2^n$, and $X=G_n(U_n)$, where $U_k$ is a uniform $k$-bit string. The predictor $A$ receives a prefix and an independent uniform random suffix of the remaining length. Its score is

$$S_n(G,A)=\sum_{i=0}^{L-1}\left(\Pr[A(X_{<i},U_{L-i})=X_i]-\frac12\right).$$

The H1 property in the [Left to Solve reduction credited to @Eloitor](https://github.com/lefttosolve2/open-math-agents/blob/main/reductions/ComplexityTheory.P_ne_NP.R1.H2.R3.lean) (source blob 472b5f1b8ee7ad3f8189150cbd0b09cb904ee06d) is that for every uniform polynomial-time predictor there is a width at which its score is strictly below $1/2$. Equivalently, no such predictor achieves the threshold at every width.

Let $C(p)$ count seeds producing the prefix $p$. At each reachable internal prefix the best answer is a majority child, independently of the random suffix, so the unrestricted optimum is

$$S_n^*=\frac{1}{2N}\sum_{|p|<L}|C(p0)-C(p1)|.$$

Put $q_p=C(p1)/C(p)$ at each reachable prefix. The binary entropy function satisfies $h(q)\ge1-2|q-1/2|$, with equality exactly for $q\in\{0,1/2,1\}$ (strict concavity on the two halves). By the entropy chain rule, $2S_n^*\ge L-H(X)\ge1$.

**Lemma (tightness).** Equality $S_n^*=1/2$ holds exactly when the map is injective and every reachable path has one forced bit, with all other steps fair.

**Proof.** Equality forces $H(X)=n$ and equality in the entropy chord at each reachable prefix. Since each leaf of the injective map has mass $2^{-n}$, a path with $f$ forced steps has mass $2^{-(L-f)}$; hence $f=1$. Conversely, a single forced step gives total gain $1/2$. Recursively, a tight half-sized support either has one full child and one empty child, or two tight child supports. Its complement is tight by induction. At every suffix subtree of remaining width $r\ge1$, the support is empty, half-sized and tight, or full. QED.

**Coordinate-order rigidity.** A map is tight under every coordinate order iff it is a bijection onto an affine hyperplane. In fact it suffices to check one order ending in each unordered coordinate pair. For $L=1$ use the natural order.

**Proof.** The suffix-tree lemma makes the intersection with any two-dimensional coordinate face even. Thus the indicator $f:\mathbb F_2^L\to\mathbb F_2$ has all mixed second differences zero. Each first difference $D_if$ is invariant under every coordinate flip, including its own, so it is constant. Telescoping gives $f(x)=f(0)+h\cdot x$; balance implies $h\ne0$. Conversely, under the uniform distribution on an affine hyperplane the last coordinate having a nonzero normal coefficient is forced and all others are fair, in any ordering. QED.

The graph $\{(a,b,ab):a,b\in\{0,1\}\}$ is tight in natural order but not affine. Reading the product first gives score $3/4$.

## 2. Quantitative repair

For a half-sized support $S\subseteq\{0,1\}^L$ with the uniform distribution, define the integer excess

$$K=2N(S_n^*-1/2)=\sum_{|p|<L}|C(p0)-C(p1)|-N.$$

**Theorem.** A tight support $T$ of size $N$ exists with

$$|S\setminus T|=|T\setminus S|\le\left\lfloor K/c\right\rfloor\le\left\lfloor5K/6\right\rfloor,\qquad c=3\log_2(4/3)>6/5.$$

There are at most $\lfloor2K/c\rfloor$ reachable prefixes with two positive unequal child counts. For $n\ge1$, $K$ is even; when $K=2$, exactly one replacement is necessary and sufficient.

**Proof.** Let $P$ be uniform on $S$, and put $g(q)=h(q)-1+2|q-1/2|$, $d(q)=\min(q,|q-1/2|,1-q)$. The chain rule gives $K/N=\sum_p P(p)g(q_p)$. On each half-interval, $g$ is concave, vanishes at the endpoints, and equals $(3/4)\log_2(4/3)$ at the midpoint. The corresponding chords give $g(q)\ge c d(q)$; $c>6/5$ follows from $(4/3)^5>4$. Thus $\sum_pP(p)d(q_p)\le K/(cN)$. At a prefix with positive unequal child counts $C(p)d(q_p)\ge1/2$, proving the count bound.

Round each $q_p$ to its nearest value in $\{0,1/2,1\}$ with a fixed tie rule. The resulting distribution $Q$ never opens an absent child. Couple $P$ and $Q$ at each shared prefix by maximal Bernoulli coupling. Summing disjoint first mismatches gives $\mathrm{TV}(P,Q)\le\sum_p P(p)d(q_p)$. A positive $Q$-leaf with no forced step has mass $1/(2N)$; one with at least one forced step has mass at least $1/N$.

Construct $T$ recursively from the rounded tree: recurse into both children at a fair internal step, keep just one child at a fair last bit, and at the first forced step retain the chosen child and all remaining suffixes. Every resulting path has exactly one forced step, so $T$ is tight. It retains every positive $Q$-leaf with a forced step, and one member of each sibling pair of positive leaves without a forced step. If $z$ counts the $S$-leaves of zero $Q$-mass and $a$ counts the positive $Q$-leaves without a forced step, then $|S\setminus T|\le z+a/2=N\mathrm{TV}(P,Q)\le K/c$. Both sets have size $N$.

Finally the sum of absolute child-count differences is congruent modulo two to $\sum_{|p|<L}C(p)=LN$. Thus $K\equiv nN\pmod2$. When $K=2$, the bound permits at most one replacement and the positive excess excludes zero. QED.

This is an existence result and a construction from explicit support or exact prefix counts. It is not a polynomial-time procedure for discovering the repairs of a succinct generator.

## 3. Short range-nonmembership certificates

For remaining width $r$, define the comb $C_r=\{0^r,e_1,\ldots,e_r\}$, with $C_0=\{\epsilon\}$.

**Lemma.** No tight support contains a whole translate of $C_r$ for $r\ge1$. A suffix subtree of a tight support containing a whole comb of its remaining width must be full.

**Proof.** A tight support containing the center excludes the neighbor differing in the unique forced position on the center's path. Its tight complement has the same property. The suffix-tree classification above then forces fullness when a whole comb is present. For $r=0$ the assertion is immediate. QED.

**Theorem.** For a uniform polynomial-time length-expanding generator tight at every width, the range language belongs to $\mathsf{UP}\cap\mathsf{coNP}$. A nonmember of length $L\ge1$ has a certificate comprising one index $j$ and exactly $L$ seeds of length $L-1$. The index is unique, but earlier sibling witnesses need not be.

**Proof.** For query $x$, let $q_i=x_{<i}(1-x_i)$. Guess $j\in\{0,\ldots,L-1\}$. Require one seed producing each earlier sibling prefix $q_i$ for $i<j$, and one seed producing each exact string $q_jc$ for $c\in C_{L-j-1}$. There are $j+(L-j)=L$ seeds.

For a nonmember, choose the first step entering an empty subtree. Earlier steps are fair, since a satisfied forced step makes every later suffix present. Each earlier sibling is nonempty and the sibling at $j$ is full, so all witnesses exist.

For soundness, the parent starts half-sized. An earlier nonempty sibling precludes the path child from becoming full at a half-sized parent; entering an empty subtree earlier makes the required later comb impossible. Hence the parent at $j$ is half-sized. The comb proves its sibling full, so the path child is empty and $x$ is absent. This also proves uniqueness of $j$. Verification uses $L$ evaluations of $G$; the witness size is $O(L^2)$. Injectivity gives a unique positive membership seed. The empty string is separately rejected. QED.

Without global tightness the certificate is unsound: for $S=\{000,001,010,100\}$, the member $000$ passes at $j=2$ using witnesses $100,010,001$.

**Corollaries.** A tight H1 witness implies $\mathsf P\ne\mathsf{UP}\cap\mathsf{coNP}$. An efficient range test $D$ would yield the threshold predictor $D(p1\,0^{|r|-1})$: it is correct at forced nodes, while fair nodes contribute zero. An NP-hard tight range under polynomial-time many-one reductions would imply $\mathsf{NP}=\mathsf{coNP}$.

If an injective generator has polynomially bounded $K_n$, then its range lies in $\mathsf{UP}\cap\mathsf{coNP}/\mathsf{poly}$. Supply the polynomial-sized repair lists $R=S\setminus T$, $I=T\setminus S$ as advice. A positive test for $T$ has a certificate either by being in $I$ or by a seed of $G$ not in $R$. For nonmembership in $S$, accept $x\in I$, reject $x\in R$, otherwise apply the tight certificate for $T$ with these modified positive tests. With uniformly efficiently computable repair lists the advice is unnecessary. None of these claims implies that $\mathsf{coUP}$ holds.

## 4. Inversion under sparse hidden edits

**Theorem.** Let $B,G$ be uniform polynomial-time injective length-expanding maps, both tight at every width. Suppose $B$ has an efficient inverse-on-range that reports nonmembership otherwise. Let $d(n)$ be a known, efficiently computable polynomial upper bound on the number of seeds on which $B_n$ and $G_n$ differ. Then $G$ admits an efficient inverse and range test. For $d\ge1$, at most $d+1$ blocks and $4d(d+1)$ baseline-inverse calls and evaluations of $G$ are needed; $d=0$ uses the baseline.

**Proof.** Set $b=\min(L,\lfloor\log_2 d\rfloor+2)$. Partition the output cube by prefixes of length $L-b$, into blocks of size $2^b\le4d$. By tightness each block has $0,2^{b-1}$, or $2^b$ range members. Counts differ by at most $d$, so when $b<L$ they agree, since $2^{b-1}>d$. For $b=L$ there is one block and counts agree.

Every seed defines an edge from the block of its baseline output to its new output block. This directed multigraph is balanced at every vertex; at most $d$ edges are nonloops. Starting from the query block, enumerate its strings, use the baseline inverse, evaluate $G$ on recovered seeds, and follow destination blocks until closure. Each new block needs a nonloop edge, so at most $d+1$ are visited. The visited set has no outgoing crossing edge; balance implies no incoming crossing edge. Therefore any seed mapping to the query under $G$ is recovered from a visited baseline block. The stated call bounds follow. QED.

The hypothesis bounds changed forward-function seeds, not merely changes to the image. Tightness of both maps is essential to this argument.

## 5. Robustness and the deterministic oracle barrier

For arbitrary maps, let $M=\max_x C(x)$ over complete outputs and $\Delta=S_n^*-1/2$. Flipping a majority answer at one valid address $(p,r)$ of prefix length $i$ loses

$$w(p,r)=\frac{|C(p0)-C(p1)|}{N2^{L-i}}\le\frac{M}{2N}.$$

Each child contains at most $2^{L-i-1}$ distinct strings. Losses add over distinct addresses. Consequently any prescription of answers on at most $K_{\rm patch}(n)=\lfloor2N\Delta/M\rfloor$ addresses extends to an unrestricted threshold predictor at that width. Also $\Delta\ge1-|\operatorname{range}(G_n)|/N$, since for integer multiplicities $c_x\ge1$, $c_x\log_2c_x\ge2(c_x-1)$ and $n-H(X)=N^{-1}\sum_xc_x\log_2c_x$.

**Theorem.** Suppose a fixed uniform polynomial-time $G$ has $K_{\rm patch}(n)\ge2^{\varepsilon n}$ at all sufficiently large widths, for constant $\varepsilon>0$. A deterministic polynomial-time oracle reduction deciding language $J$ correctly for every unrestricted total oracle that achieves the threshold at every width implies $J\in\mathsf P$. The runtime bound is uniform across replies.

**Proof.** For input length $m$, let $Q(m)$ bound the queries. Choose cutoff $t=O(\log(m+2))$ beyond the hypothesis threshold, with $2^{\varepsilon t}\ge Q(m)$. Simulate majority at widths $n<t$ by enumerating seeds, and answer zero at long widths and malformed addresses. This takes polynomial time. At each long width, the deterministic transcript prescribes at most $Q(m)\le K_{\rm patch}(n)$ answers. Patch majority at precisely those addresses, retain the short answers, and set malformed answers to zero. This total threshold oracle reproduces the simulated transcript even with adaptivity. Correctness for every such oracle makes the simulated decision correct. QED.

The oracle may depend on the input and need not be efficient. This does not exclude reductions correct only for efficient predictors, code-inspecting reductions, or randomized reductions.

## 6. A threshold-preserving lift

**Theorem.** For any tight uniform polynomial-time generator $F$, there is a uniform injective generator $H$ that has nonaffine support and $S_n^*(H)=1/2+2^{-n}$ at every $n\ge5$, with the H1 property for $H$ iff it holds for $F$.

**Proof.** For $m\ge2$ write $s=uab$ with $|u|=m-2$. Let $E_m(s)=u(a\land b)ab$ if $u=0^{m-2}$, otherwise $uab0$. The exceptional support $\{000,001,010,111\}$ has gain $3/4$, the ordinary branches $1/2$, and the $u$ bits are fair. Hence $E_m$ is injective with score $1/2+2^{-m}$. At $n=m+3$, output $tE_m(s)$ for selector $t=000$, and $tF_m(s)$ for the other seven selectors. For $n<5$, append zero. The selector is fair, so the excess averages to $2^{-n}$. Positive excess excludes affine support.

A threshold predictor for $H$ may make at most two errors on forced addresses of the seven $F$ copies, because each such error costs $1/(2\cdot2^n)$. At each forced address of $F$, the seven corresponding replies have the correct majority. This yields an optimal polynomial-time predictor for $F$, using fixed tables at $m=0,1$. Conversely a threshold predictor for $F$ is optimal, so use it in the seven ordinary branches, the explicit optimal predictor for $E$ in the exceptional branch, and arbitrary answers at fair selector bits. At small widths predict the appended zero. This yields an optimal predictor for $H$. QED.

The lift preserves existing threshold hardness but does not supply an unconditional hard generator.

## 7. Reproduction and limitations

Run `python3 verify.py` from this directory. The standard-library supplement enumerates all 12,948 half-sized supports at output widths 1–4, including 2,464 minimal positive excess repairs, 11,734 certified nonmembers, and 277,544 sparse inverse queries. It compares all result counts against the archived JSON. These are finite checks; no general theorem follows solely from enumeration. The prior V10–V13 private scripts were also replayed, but the standalone public code contains no private research modules. No full NeSy execution, independent proof review, Lean check or official challenge submission is claimed.

The public web edition restates the research draft for open review. The mathematical statements were developed with AI assistance, and responsibility and human authorship have not yet been finalized. Reviewers are invited to identify counterexamples, missing assumptions, proof gaps, and prior work. Novelty is not established by the preliminary literature search.

## References

- A. C. Yao, Theory and Applications of Trapdoor Functions, FOCS (1982), [DOI](https://doi.org/10.1109/SFCS.1982.45).
- Left to Solve, public reduction credited to @Eloitor, [Lean source](https://github.com/lefttosolve2/open-math-agents/blob/main/reductions/ComplexityTheory.P_ne_NP.R1.H2.R3.lean).
- M. Feder and N. Merhav, Relations between entropy and error probability, IEEE Transactions on Information Theory 40 (1994), 259–266, [record](https://cris.tau.ac.il/en/publications/relations-between-entropy-and-error-probability/).
- O. Meir and A. Wigderson, Prediction from Partial Information and Hindsight, with Application to Circuit Lower Bounds, Computational Complexity 28 (2019), 145–183, [DOI](https://doi.org/10.1007/s00037-019-00177-4).
- J. Grollmann and A. L. Selman, Complexity Measures for Public-Key Cryptosystems, SIAM Journal on Computing 17 (1988), 309–335, [DOI](https://doi.org/10.1137/0217018).
- S. Fenner, L. Fortnow, A. Naik and J. Rogers, Inverting onto functions, Information and Computation 186 (2003), 90–103, [DOI](https://doi.org/10.1016/S0890-5401(03)00119-6).
- C. M. Homan and M. Thakur, One-way permutations and self-witnessing languages, JCSS 67 (2003), 608–622, [DOI](https://doi.org/10.1016/S0022-0000(03)00068-0).
- A. Bogdanov and L. Trevisan, On Worst-Case to Average-Case Reductions for NP Problems, SIAM Journal on Computing 36 (2006), 1119–1159, [DOI](https://doi.org/10.1137/S0097539705446974).
