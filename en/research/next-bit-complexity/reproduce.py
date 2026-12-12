#!/usr/bin/env python3
"""Finite checks for the review manuscript, using only the Python standard library.
Reimplementation of the selected mathematics in V10--V13. No private source
modules are imported. These checks are not asymptotic proofs or peer review.
Run: python3 reproduce.py > finite-results.json
"""
from collections import Counter, deque
from fractions import Fraction
from itertools import combinations, permutations, product
import json


def cube(width):
    return list(product((0, 1), repeat=width))


def counts(rows):
    return Counter(x[:i] for x in rows for i in range(len(x) + 1))


def imbalance(rows):
    L = len(rows[0]); C = counts(rows)
    return sum(abs(C[p+(0,)]-C[p+(1,)]) for p in C if len(p)<L)


def tight(rows):
    return len(set(rows)) == len(rows) == 1 << (len(rows[0])-1) and imbalance(rows)==len(rows)


def repair(rows):
    L = len(rows[0]); C = counts(rows); result = set()
    def walk(p):
        a, b = C[p+(0,)], C[p+(1,)]
        assert a+b>0
        if 4*min(a,b)<=a+b:
            bit = int(b>a)
            result.update(p+(bit,)+s for s in cube(L-len(p)-1))
        elif len(p)==L-1:
            result.add(p+(0,))
        else:
            walk(p+(0,)); walk(p+(1,))
    walk(())
    return result


def halfsets(L):
    return combinations(cube(L), 1<<(L-1))


def cert_candidates(S, x):
    """Exhaust all positions j. Test existence of the exact witnesses.
    Membership lookup here is only finite ground truth, not a polytime algorithm.
    """
    L=len(x); C=counts(S); S=set(S)
    for j in range(L):
        if any(not C[x[:i]+(1-x[i],)] for i in range(j)):
            continue
        q=x[:j]+(1-x[j],); r=L-j-1
        tail=[(0,)*r]+[tuple(int(k==i) for k in range(r)) for i in range(r)]
        if all(q+c in S for c in tail):
            yield j


def is_hyperplane(S, L):
    for h in cube(L)[1:]:
        if len({sum(a*b for a,b in zip(h,x))%2 for x in S})==1:
            return True
    return False


def pair_orders(L):
    if L==1: return [(0,)]
    return [tuple(k for k in range(L) if k not in ij)+ij for ij in combinations(range(L),2)]


def lookup_after_edits(B, G, L, d, x):
    if not d: return B.get(x), 1, 0
    b=min(L,d.bit_length()+1); cut=L-b
    q=deque([x[:cut]]); seen=set(q); calls=0; got=None
    while q:
        p=q.popleft()
        for suffix in cube(b):
            calls+=1; s=B.get(p+suffix)
            if s is None: continue
            y=G[s]
            if y==x: got=s
            dest=y[:cut]
            if dest not in seen: seen.add(dest); q.append(dest)
    return got,calls,len(seen)


def main():
    totals=Counter(); by_width={}
    for L in range(1,5):
        n=L-1; N=1<<n; tally=Counter(); xs=cube(L)
        for S in halfsets(L):
            K=imbalance(S)-N
            assert K>=0 and K%2==0
            T=repair(S); d=len(set(S)-T)
            assert tight(list(T)) and d==len(T-set(S)) and 6*d<=5*K
            tally['half_supports']+=1
            if K==2:
                assert d==1; tally['minimal_slack_repairs']+=1
            # Test the coordinate-order criterion even on non-tight supports.
            sym=all(tight([tuple(x[i] for i in order) for x in S]) for order in pair_orders(L))
            assert sym==is_hyperplane(S,L)
            tally['symmetry_cases']+=1
            if K==0:
                tally['tight_supports']+=1
                for x in xs:
                    js=list(cert_candidates(S,x))
                    assert len(js)==int(x not in S)
                    tally['certificate_decisions']+=1
                    tally['nonmembers_certified']+=len(js)
            # Exact advice changes recover membership of S from T.
            removed=set(S)-T; inserted=T-set(S)
            for x in xs:
                accepted=x in inserted or (x not in removed and bool(list(cert_candidates(tuple(T),x))))
                assert accepted==(x not in S)
                tally['advice_decisions']+=1
        by_width[str(L)]=dict(tally); totals.update(tally)
    for L in range(1,4):
        supports=[S for S in halfsets(L) if tight(S)]
        for baseline in supports:
            inverse={x:i for i,x in enumerate(baseline)}
            for support in supports:
                for G in permutations(support):
                    d=sum(a!=b for a,b in zip(baseline,G)); true={y:i for i,y in enumerate(G)}
                    for x in cube(L):
                        s,calls,blocks=lookup_after_edits(inverse,G,L,d,x)
                        assert s==true.get(x)
                        assert calls<=max(1,4*d*(d+1)) and blocks<=d+1
                        totals['sparse_inverse_queries']+=1
    # Full multiset tests of the exact point-loss expression at widths 1..3.
    for L in range(1,4):
        N=1<<(L-1); xs=cube(L)
        for outputs in product(xs,repeat=N):
            C=counts(outputs); M=max(C[x] for x in xs)
            opt=Fraction(imbalance(outputs),2*N)
            deficit=1-Fraction(len(set(outputs)),N)
            assert opt-Fraction(1,2)>=deficit
            for i in range(L):
                for p in cube(i):
                    a,b=C[p+(0,)],C[p+(1,)]
                    # Difference between two answer choices at a single (p,r).
                    loss=Fraction(max(a,b),N*(1<<(L-i)))-Fraction(min(a,b),N*(1<<(L-i)))
                    assert loss==Fraction(abs(a-b),N*(1<<(L-i)))<=Fraction(M,2*N)
                    totals['address_weight_checks']+=1
            totals['multiset_generators']+=1
    # V11 rare nonlinear branch and V12 redundant lift, with exhaustive small base supports.
    for m in range(2,7):
        def rare(s):
            u,a,b=s[:-2],s[-2],s[-1]
            return u+(a&b,a,b) if not any(u) else u+(a,b,0)
        E=[rare(s) for s in cube(m)]
        assert len(set(E))==1<<m
        assert Fraction(imbalance(E),2*len(E))==Fraction(1,2)+Fraction(1,1<<m)
        bases=[tuple(s+(0,) for s in cube(m))] if m>2 else [S for S in halfsets(3) if tight(S)]
        for S in bases:
            H=[t+x for t in cube(3) for x in (E if t==(0,0,0) else S)]
            n=m+3; N=1<<n; C=counts(H)
            assert len(set(H))==N and imbalance(H)-N==2
            CF=counts(S)
            for p in CF:
                if len(p)==m+1:continue
                if bool(CF[p+(0,)])==bool(CF[p+(1,)]):continue
                # Each prescribed valid random suffix at a forced node has the same loss.
                for t in cube(3)[1:]:
                    q=t+p
                    assert Fraction(abs(C[q+(0,)]-C[q+(1,)]),N*(1<<(n+1-len(q))))==Fraction(1,2*N)
                    totals['lift_forced_weights']+=1
            for err in range(3):
                for wrong in combinations(range(7),err):
                    assert sum(int(i not in wrong) for i in range(7))>=4
                    totals['majority_patterns']+=1
            totals['redundant_lifts']+=1
    # Explicit non-tight counterexample to certificate soundness without the promise.
    S=((0,0,0),(0,0,1),(0,1,0),(1,0,0))
    assert list(cert_candidates(S,(0,0,0)))==[2] and not tight(S)
    print(json.dumps({'status':'all_assertions_passed','counts':dict(totals),'by_output_width':by_width,
                      'scope':'Finite checks only; mathematical proofs are in the manuscript.'},indent=2))

if __name__=='__main__':main()
