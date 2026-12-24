# Cannot Connect to Cluster

## Symptom

<!-- Describe the problem from the user's perspective. Provide the undesirable condition or symptom that the user may want to correct. This could be an error message or an undesirable state.
-->

When I open a cluster in Busola, I see **Cluster Not Reachable**.

## Cause

- The kubeconfig is incorrect.
- The cluster is offline.
- The cluster's access control list (ACL) blocks the Busola backend. Even if the ACL allows your IP address and `kubectl` works on your computer, the hosted dashboard connects from a different address.

## Solution

1. Check your kubeconfig by running `kubectl cluster-info` with the same context. See [kubectl](https://kubernetes.io/docs/reference/kubectl/).
2. Ask your cluster administrator whether the ACL allows connections from the Busola backend. Once the backend can reach the cluster, choose **Retry** in the dashboard.

If the hosted dashboard cannot access the cluster, [run Busola locally](../../contributor/busola-docker.md) from an allowed address or [deploy Busola inside the cluster](../01-40-deploy-access-kubernetes.md#deploying-busola-in-a-kubernetes-cluster). Open the cluster in that instance of Busola.
